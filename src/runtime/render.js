import { normolizeVnode, shapeFlags } from "./vnode"
import { isBoolean } from "@/utils"
import { mountComponent } from "./component"

export function render(VNode, container) {
    const preVnode = container._vnode
    if (!VNode) {
        if (preVnode) {
            unmount(preVnode)
        }
    } else {
        patch(preVnode, VNode, container) // 单纯的patch函数只更新属性,不移动位置,只有patchkeychildren的时候才会移动位置
    }
    container._vnode = VNode
}

// 为什么不把移动逻辑写在 patch 里？
// 这体现了职责单一原则，主要有以下考虑：
// 维度     patch (修补)          Diff 算法 (移动)
// 关注点   节点内部长什么样？     节点在外部排第几？
// 执行时机 只要 key 相同就执行。  只有当新旧顺序不一致时才执行移动。
// 性能消耗 相对较低（修改属性）。  较高（涉及 DOM 树的重排）。
function unmount(VNode) {
    const { shapeFlag, el } = VNode // 这里这个el记载的是这个Vnode的真实挂载节点而不是虚拟节点
    if (shapeFlag & shapeFlags.COMPONENT) { //先看是不是组件
        unmountComponent(VNode)
    } else if (shapeFlag & shapeFlags.FRAGMENT) { //再看是不是fragment
        unmountFragment(VNode)
    } else {
        el.parentNode.removeChild(el) // 如果是text和element,可以直接卸载
    }
}

function unmountComponent(VNode) {

}

function unmountFragment(VNode) {
    let { el: cur, anchor: end } = VNode // 让el作为开始
    const parentNode = cur.parentNode // 找到父节点
    while (cur != end) {
        let next = cur.nextSibling // 取下一个
        parentNode.removeChild(cur) // 删除当前节点
        cur = next // 下一个成为当前的目标
    }
    parentNode.removeChild(end) // 最后收尾
}

function unmountChildren(children) { // 遍历每个孩子,对他们执行unmount
    children.forEach(children => {
        unmount(children)
    })
}

function patch(preVnode, VNode, container, anchor) {
    if (preVnode && !isSameNode(preVnode, VNode)) {
        unmount(preVnode)
        preVnode = null
    }
    const { shapeFlag } = VNode
    if (shapeFlag & shapeFlags.COMPONENT) {
        processComponent(preVnode, VNode, container, anchor)
    } else if (shapeFlag & shapeFlags.TEXT) {
        processText(preVnode, VNode, container, anchor)
    } else if (shapeFlag & shapeFlags.FRAGMENT) {
        processFragment(preVnode, VNode, container, anchor)
    } else {
        processElement(preVnode, VNode, container, anchor)
    }
}

function isSameNode(preVnode, VNode) {
    return preVnode.type === VNode.type
}

function updateComponent(preVnode, VNode) {
    VNode.component = preVnode.component
    VNode.component.next = VNode
    VNode.component.update() // 直接复用逻辑,更新组件
}

function processComponent(preVnode, VNode, container, anchor) {
    if (preVnode) {
        // shouldUpdateComponent
        updateComponent(preVnode, VNode) // 被动更新
    } else {
        mountComponent(VNode, container, anchor, patch)
    }
}

function processText(preVnode, VNode, container, anchor) {
    if (preVnode) {
        VNode.el = preVnode.el
        preVnode.el.nodeValue = VNode.children // 复用已有节点,没有必要创建新节点
    } else {
        mountTetxNode(VNode, container, anchor)
    }
}

function processFragment(preVnode, VNode, container, anchor) {
    const fragmentStartAnchor = (VNode.el = preVnode ? preVnode.el : document.createTextNode("")) // 如果有,就先继承,如果没有就新创建
    const fragmentEndAnchor = (VNode.anchor = preVnode ? preVnode.anchor : document.createTextNode(""))
    if (preVnode) {
        patchChildren(preVnode, VNode, container, fragmentEndAnchor)
    } else {
        container.insertBefore(fragmentStartAnchor, anchor) // 插入前先绑定锚点
        container.insertBefore(fragmentEndAnchor, anchor)
        mountChildren(VNode.children, container, fragmentEndAnchor) // 保证插入的时候永远插在尾标记的最前面,这样可以保证Fragment节点不丢失
    }
}

// 挂载 Fragment (重点来了)
// 调用 processFragment。
// 关键步骤 A：创建两个空文本节点作为锚点：StartAnchor 和 EndAnchor。
// 关键步骤 B：先把这两个门神插进去。
// container.insertBefore(StartAnchor, null)
// container.insertBefore(EndAnchor, null)
// DOM: [ p(前言), StartAnchor, EndAnchor ]
// 关键步骤 C：挂载 Fragment 的孩子 (A 和 B)。
// 注意！ 这里调用 mountChildren 时，传入的 anchor 是 EndAnchor（看你代码里的 fragmentEndAnchor）。
// 挂载 A：container.insertBefore(A, EndAnchor) -> A 插在 EndAnchor 前面。
// 挂载 B：container.insertBefore(B, EndAnchor) -> B 插在 EndAnchor 前面。
// DOM: [ p(前言), StartAnchor, span(A), span(B), EndAnchor ]

function processElement(preVnode, VNode, container, anchor) {
    if (preVnode) {
        patchElement(preVnode, VNode)
    } else {
        mountElement(VNode, container, anchor)
    }
}

function patchElement(preVnode, VNode) {
    VNode.el = preVnode.el
    patchProps(preVnode.props, VNode.props, VNode.el) //同理,传入我们想要比较的东西和挂载的容器
    patchChildren(preVnode, VNode, VNode.el)
}

function patchProps(preVnodeProps, VNodeProps, el) {
    if (preVnodeProps === VNodeProps) {
        return
    }
    preVnodeProps = preVnodeProps || {} // 不使用默认传参,因为那个只有undefined才会生效,然而这个有可能是null
    VNodeProps = VNodeProps || {}
    for (const key in VNodeProps) { // 处理老的有,新的有,但是变化的情况和老的没有,新的有的情况
        if (key === 'key') continue
        const newValue = VNodeProps[key]
        const oldValue = preVnodeProps[key]
        if (oldValue !== newValue) {
            patchDomProps(newValue, oldValue, key, el)
        }
    }
    for (const key in preVnodeProps) { // 处理老的有,新的没有的情况
        if (!(key in VNodeProps) && (key != 'key')) {
            // 将 newValue 传为 null，触发 patchDomProps 内部的逻辑去移除它
            patchDomProps(null, preVnodeProps[key], key, el);
        }
    }
}

function patchDomProps(newValue, oldValue, key, el) { // 类似于mountProps的处理逻辑
    switch (key) {
        case 'class':
            el.className = newValue || ''
            break
        case 'style':
            if (newValue && typeof newValue === 'object' && !Array.isArray(newValue)) {
                for (const styleName in newValue) {
                    if (typeof styleName === 'string') {
                        el.style[styleName] = newValue[styleName]
                    }
                }
            }
            if (oldValue && typeof oldValue === 'object' && !Array.isArray(oldValue)) {
                for (const styleName in oldValue) {
                    if (typeof styleName === 'string') {
                        if (!newValue || newValue[styleName] == null) {
                            el.style[styleName] = ''
                        }
                    }
                }
            }
            break
        default:
            if (/^on[^a-z]/.test(key)) { // 事件监听器
                const eventName = key.slice(2).toLowerCase() // 这个逻辑可以完整的处理三种情况
                if (oldValue) { // 删掉老的
                    el.removeEventListener(eventName, oldValue)
                }
                if (newValue) { // 添加新的
                    el.addEventListener(eventName, newValue)
                }
            } else if (domPropsRE.test(key)) { // 有些元素必须使用props来设置
                if (newValue === '' && typeof el[key] === 'boolean') { // 防止类似于checked之类情况的出现
                    newValue = true
                }
                el[key] = newValue
            } else {
                if (newValue === null || newValue === false) { // 防止类似于{"a" : false } 的情况
                    el.removeAttribute(key)
                } else {
                    el.setAttribute(key, newValue)
                }
            }
    }
}

function patchChildren(preVnode, VNode, el, anchor) {
    const { shapeFlag: preVnodeShapeFlag, children: preVnodeChildren } = preVnode
    const { shapeFlag: VNodeShapeFlag, children: VNodeChildren } = VNode
    if (VNodeShapeFlag & shapeFlags.TEXT_CHILDREN) { // n2:TEXT
        if (preVnodeShapeFlag & shapeFlags.TEXT_CHILDREN) { // n1:TEXT
            el.textContent = VNodeChildren // n2是字符串
        } else if (preVnodeShapeFlag & shapeFlags.ARRAY_CHILDREN) { // n1:ARRAY
            unmountChildren(preVnodeChildren) // 先卸载,再挂载文本节点
            el.textContent = VNodeChildren
        } else { // n1:null
            el.textContent = VNodeChildren
        }
    } else if (VNodeShapeFlag & shapeFlags.ARRAY_CHILDREN) { // n2:ARRAY
        if (preVnodeShapeFlag & shapeFlags.TEXT_CHILDREN) { // n1:TEXT
            el.textContent = ''
            mountChildren(VNodeChildren, el, anchor) // 然后复用挂载孩子的逻辑
        } else if (preVnodeShapeFlag & shapeFlags.ARRAY_CHILDREN) { // n1:ARRAY
            if (preVnodeChildren?.[0] && preVnodeChildren[0].key != null && VNodeChildren?.[0] && VNodeChildren[0].key != null) {
                patchKeyChildrenByFastDiff(preVnodeChildren, VNodeChildren, el, anchor) // 核心的diff算法
            } else {
                patchUnKeyChildren(preVnodeChildren, VNodeChildren, el, anchor) // 没有key情况下的算法
            }
        } else { // n1:null
            mountChildren(VNodeChildren, el, anchor)
        }
    } else { // n2:null
        if (preVnodeShapeFlag & shapeFlags.TEXT_CHILDREN) { // n1:TEXT
            el.textContent = ''
        } else if (preVnodeShapeFlag & shapeFlags.ARRAY_CHILDREN) { // n1:ARRAY
            unmountChildren(preVnodeChildren)
        } else { // n1:null
            // 不用管他
        }
    }
}

function patchKeyChildren(preVnodeChildren, VNodeChildren, el, anchor) {
    let maxNewIndexSoFar = 0
    const map = new Map()
    preVnodeChildren.forEach((prev, j) => {
        map.set(prev.key, { prev, j })
    })
    for (let i = 0; i < VNodeChildren.length; i++) {
        const next = VNodeChildren[i]
        if (map.has(next.key)) {
            const { prev, j } = map.get(next.key)
            patch(prev, next, el, anchor)
            if (j < maxNewIndexSoFar) {
                const curAnchor = i === 0 ? preVnodeChildren[i] : VNodeChildren[i - 1].el.nextSibling
                el.insertBefore(next.el, curAnchor)
            } else {
                maxNewIndexSoFar = j
            }
            map.delete(next.key)
        } else {
            const curAnchor = i === 0 ? preVnodeChildren[i] : VNodeChildren[i - 1].el.nextSibling
            patch(null, next, el, curAnchor)
        }
    }
    map.forEach(({ prev }) => {
        unmount(prev)
    })
}


function patchKeyChildrenByFastDiff(preVnodeChildren, VNodeChildren, el, anchor) {
    let i = 0
    let e1 = preVnodeChildren.length - 1
    let e2 = VNodeChildren.length - 1
    while (i <= e1 && i <= e2 && preVnodeChildren[i].key === VNodeChildren[i].key) { // 预处理前置节点
        patch(preVnodeChildren[i], VNodeChildren[i], el, anchor)
        i++
    }
    while (i <= e1 && i <= e2 && preVnodeChildren[e1].key === VNodeChildren[e2].key) { // 预处理后置节点
        patch(preVnodeChildren[e1], VNodeChildren[e2], el, anchor)
        e1--
        e2--
    }
    if (i > e1 && i <= e2) { // 处理只有新增节点的情况
        for (let j = i; j <= e2; j++) {
            const curAnchor = VNodeChildren[e2 + 1] ? VNodeChildren[e2 + 1].el : anchor
            patch(null, VNodeChildren[j], el, curAnchor)
        }
    } else if (i < e1 && i >= e2) { // 处理只有卸载节点的情况
        for (let j = i; j <= e1; j++) {
            unmount(preVnodeChildren[j])
        }
    } else {
        let maxNewIndexSoFar = 0
        const map = new Map()
        for (let j = i; j <= e1; j++) {
            const prev = preVnodeChildren[j]
            map.set(prev.key, { prev, j })
        }
        const source = new Array(e2 - i + 1).fill(-1) //新旧节点位置映射表
        const toMouted = []
        let move = false
        for (let k = i; k <= e2; k++) {
            const next = VNodeChildren[k]
            if (map.has(next.key)) {
                const { prev, j } = map.get(next.key)
                patch(prev, next, el, anchor)
                if (j < maxNewIndexSoFar) {
                    move = true
                } else {
                    maxNewIndexSoFar = j
                }
                source[k - i] = j
                map.delete(next.key)
            } else {
                toMouted.push(k)
            }
        }
        map.forEach(({ prev }) => {
            unmount(prev)
        })
        if (move) { // 到这个阶段,才会真正的操作真实dom树
            const seq = getSequence(source)
            let j = seq.length - 1
            for (let k = source.length - 1; k >= 0; k--) { // 倒序遍历,在处理k时,k+1已经被处理过了,可以使用insertbefore
                if (seq[j] === k) { // 最长子序列存的是scoure数组里面最长子序列在scoure数组里面对应的下标,下标相同,代表这个值是LIS的一部分
                    j-- // 直接移动
                } else {
                    const pos = k + i // 我们当前真正处理的下标
                    const nextPos = pos + 1 // 已经处理好的下标
                    const curAnchor = VNodeChildren[nextPos] ? VNodeChildren[nextPos].el : anchor // 现在的锚点是我们处理节点的下一个,也就是已经挂载到真实dom树上面的节点
                    if (source[k] === -1) { // 旧的里面没有,直接挂载
                        patch(null, VNodeChildren[pos], el, curAnchor)
                    } else {
                        el.insertBefore(VNodeChildren[pos].el, curAnchor)
                    }
                }
            }
        } else if (toMouted.length) {
            for (let k = toMouted.length - 1; k >= 0; k--) {
                const curAnchor = VNodeChildren[toMouted[k] + 1] ? VNodeChildren[toMouted[k] + 1].el : anchor
                patch(null, VNodeChildren[toMouted[k]], el, curAnchor)
            }
        }
    }
}

function getSequence(source) { // 贪心加二分加倒序回溯
    const arr = [source[0]] // Arr: 维护一个递增的序列,我们使用贪心算法使这个递增序列的前面尽可能小,它最后用来返回LIS的数组下标
    const position = [0] // 记住每一个数在被处理时，它在递增序列中能够排到的最高位置
    for (let i = 0; i < source.length; i++) {
        if (source[i] === -1) { // 处理新有旧无情况时,因为他们肯定会在逻辑里面处理挂载,所以直接跳过
            continue
        }
        if (source[i] > arr[arr.length - 1]) { // 情况一:如果 source[i] 比 arr 最后一个元素还大，说明它延长了序列
            arr.push(source[i])
            position.push(arr.length - 1) // （它是当前最长序列的最后一个）
        } else { // 二分查找它在arr里面的位置
            let l = 0
            let r = arr.length - 1
            while (l <= r) {
                let mid = ~~((l + r) / 2)
                if (source[i] > arr[mid]) {
                    l = mid + 1
                } else if (source[i] < arr[mid]) {
                    r = mid - 1
                } else {
                    l = mid
                    break
                }
            }
            arr[l] = source[i]  // 替换 (Replace) 如果 source[i] 触发了二分查找并替换了 arr[l]
            position.push(l) // postion就是l这个位置
        }
    }
    let cur = arr.length - 1 // 回溯确定真正的LIS下标,cur是当前正在寻找的层级（排位）索引
    for (let i = position.length - 1; i >= 0 && cur >= 0; i--) { // 遍历position
        if (position[i] === cur) { // 如果层级一样
            arr[cur] = i // 把下标i存到当前层级里面
            cur--
        }
    }
    return arr
}
function patchUnKeyChildren(preVnodeChildren, VNodeChildren, el, anchor) {
    const oldLength = preVnodeChildren.length
    const newLength = VNodeChildren.length
    const commonLength = Math.min(oldLength, newLength)
    for (let i = 0; i < commonLength; i++) {
        patch(preVnodeChildren[i], VNodeChildren[i], el, anchor)
    }
    if (oldLength > newLength) {
        unmountChildren(preVnodeChildren.slice(newLength)) // 如果旧的多,我们直接复用unmountchildren的逻辑把多余的部分卸载
    } else if (newLength > oldLength) {
        mountChildren(VNodeChildren.slice(oldLength), el, anchor) // 如果新的多,我们直接复用mountchidren的逻辑添加新增孩子
    }
}
function mountTetxNode(VNode, container, anchor) {
    const TextNode = document.createTextNode(VNode.children) // 如果Vnode是TextNode类型,那么它的children一定是文本
    VNode.el = TextNode
    container.insertBefore(TextNode, anchor)
}

function mountElement(VNode, container, anchor) {
    const { type, props } = VNode
    const el = document.createElement(type) // 创建dom树上的真实节点
    patchProps(null, props, el)
    const { shapeFlag, children } = VNode
    if (shapeFlag & shapeFlags.TEXT_CHILDREN) {
        el.textContent = children; // 如果是文本,直接挂载到我们创建的el下面
    } else if (shapeFlag & shapeFlags.ARRAY_CHILDREN) {
        mountChildren(children, el)
    }
    container.insertBefore(el, anchor)
    // container.appendChild(el)
    VNode.el = el // 记录这个真实节点
}

const domPropsRE = /[A-Z]|^(value|checked|selected|muted|disabled)$/

function mountProps(props, el) {
    for (const key in props) {
        const value = props[key]
        switch (key) {
            case 'class':
                el.className = value
                break
            case 'style':
                for (const styleName in value) {
                    el.style[styleName] = value[styleName]
                }
                break
            default:
                if (/^on[^a-z]/.test(key)) { // 事件监听器
                    const eventName = key.slice(2).toLowerCase()
                    el.addEventListener(eventName, value)
                } else if (domPropsRE.test(key)) { // 有些元素必须使用props来设置
                    if (value === '' && typeof el[key] === 'boolean') { // 防止类似于checked之类情况的出现
                        value = true
                    }
                    el[key] = value
                } else {
                    if (value === null || value === false) { // 防止类似于{"a" : false } 的情况
                        el.removeAttribute(key)
                    } else {
                        el.setAttribute(key, value)
                    }
                }
        }
    }
}

function mountChildren(children, el, anchor) {
    children.forEach(children => {
        children = normolizeVnode(children)
        patch(null, children, el, anchor) // 递归遍历
    })
}

