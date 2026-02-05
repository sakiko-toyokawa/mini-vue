import { reactive } from '../reactive/reactive'
import { Fragment, h, normolizeVnode, Text } from './vnode'
import { effect } from '../reactive/effect'
import { queueJob } from './scheduler'
import { compile } from '@/compiler/compile'
import { renderList } from './helpers'
import { resolveComponent } from './creatapp'

// createApp({
//   setup() {
//     // 定义响应式状态
//     const count = ref(0);
//     // 定义修改状态的方法
//     const add = () => count.value++;

//     // 返回的对象会被合并到渲染上下文 ctx 中
//     return {
//       count,
//       add,
//     };
//   },
//   render(ctx) {
//     // 渲染函数通过 ctx 访问 setup 返回的变量和方法
//     return [
//       h('div', null, ctx.count),
//       h(
//         'button',
//         {
//           onClick: ctx.add,
//         },
//         'add'
//       ),
//     ];
//   },
// }).mount('#app');

function fallThrough(instance, subTree) {
    if (Object.keys(instance.attrs).length) { // 实现属性继承
        subTree.props = {
            ...subTree.props,
            ...instance.attrs
        }
    }
}
export function mountComponent(VNode, container, anchor, patch) {
    const { type: Component, props: VnodeProps } = VNode
    const instance = {
        props: null,
        attrs: null,
        setupState: null,
        ctx: null, // ctx里面既可以取到props里面的属性,又可以取到setupState里面的属性
        isMounted: false,
        update: null,
        preSubTree: null,
        next: null
    }

    initProps(instance, VNode)
    instance.setupState = Component.setup?.(instance.props, { attrs: instance.attrs }) // 组合式api里面会有setup,我们需要执行它并返回它的返回值,类似上面那种

    instance.ctx = { // 真正的vue源码是用代理实现的
        ...instance.props,
        ...instance.setupState,
        h,
        Text,
        Fragment,
        renderList,
        resolveComponent
    }
    if (!Component.render && Component.template) { // 处理只有模板的情况
        let { template } = Component
        if (template[0] === '#') {
            const el = document.querySelector(template);
            template = el ? el.innerHTML : '';
        }
        const code = compile(template)
        Component.render = new Function('ctx', code)
    }

    instance.update = effect(() => {
        if (!instance.isMounted) { // 首次更新
            const subTree = normolizeVnode(Component.render(instance.ctx))  // 把render函数的返回值处理成正常Vnode
            fallThrough(instance, subTree)
            patch(null, subTree, container, anchor) // patch函数把虚拟dom变成真实dom挂载到真实节点上面,挂载的地方根据锚点和组件所在的位置决定
            instance.preSubTree = subTree
            VNode.el = subTree.el // patch会给subTree一个el,我们把它挂载到真实Vnode上面
            instance.isMounted = true
        } else {
            if (instance.next) { // 被动更新
                VNode = instance.next
                instance.next = null
                initProps(instance, VNode) // 被动更新只有可能是props变了
                instance.ctx = { // 真正的vue源码是用代理实现的
                    ...instance.props,
                    ...instance.setupState,
                    h,
                    Text,
                    Fragment,
                    renderList,
                    resolveComponent
                }
            }
            const subTree = normolizeVnode(Component.render(instance.ctx))  // 把render函数的返回值处理成正常Vnode
            fallThrough(instance, subTree)
            const prev = instance.preSubTree
            patch(prev, subTree, container, anchor) // 现在我们执行更新逻辑
            instance.preSubTree = subTree
            VNode.el = subTree.el
        }
    }, {
        scheduler: queueJob
    }) // 用effect包裹,这样当里面的响应式数据更新的时候,update函数将自动触发,而且effect会自动执行一次,这样我们就可以复用逻辑,不写mount
    VNode.Component = instance // 记录组件自身用来记录被动更新时的新Vnode
}

// const Comp = {
//   props: ['foo'],
//   render(ctx) {
//     return h('div', { class: 'a', id: ctx.bar }, ctx.foo);
//   },
// };

// const vnodeProps = {
//   foo: 'foo',
//   bar: 'bar',
// };

// const vnode = h(Comp, vnodeProps);
// render(vnode, root); // 渲染为 <div class="a" id="bar">foo</div>

function initProps(instance, VNode) {
    const { type: Component, props: VnodeProps } = VNode // 如果渲染的是组件,那么type就是上面我们需要识别的组件
    const props = instance.props = {}
    const attrs = instance.attrs = {}
    for (const key in VnodeProps) { // 如果组件的props声明了一个数据,那么父组件里面传递的props就该是props里面的数据,否则就该存到attrs里面
        if (Component.props?.includes(key)) {
            props[key] = VnodeProps[key]
        } else {
            attrs[key] = VnodeProps[key]
        }
    }

    instance.props = reactive(instance.props)
}
