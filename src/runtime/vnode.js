import { isArray, isNumber, isString, isObject } from "@/utils"

export const shapeFlags = {
    ELEMENT: 1,
    TEXT: 1 << 1,
    FRAGMENT: 1 << 2,
    COMPONENT: 1 << 3,
    TEXT_CHILDREN: 1 << 4,
    ARRAY_CHILDREN: 1 << 5,
    CHILDREN: (1 << 4) | (1 << 5)
}

export const Text = Symbol('Text')
export const Fragment = Symbol('Fragment')


/**
 * * @param {string | Object | Text | Fragment} type
 * @param {Object | null} props
 * @param {string | Array | null} children
 * @returns VNode
 * */

export function h(type, props, children) {
    let shapeFlag = 0
    if (isString(type)) {
        shapeFlag = shapeFlags.ELEMENT
    } else if (type === Text) {
        shapeFlag = shapeFlags.TEXT
    } else if (type === Fragment) {
        shapeFlag = shapeFlags.FRAGMENT
    } else {
        shapeFlag = shapeFlags.COMPONENT
    }

    if (isString(children) || isNumber(children)) {
        shapeFlag |= shapeFlags.TEXT_CHILDREN
        children = children.toString()
    } else if (isArray(children)) {
        shapeFlag |= shapeFlags.ARRAY_CHILDREN
    } else if (isObject(children) && children.shapeFlag) {
        // --- 逻辑优化 2: 处理单个 VNode 对象的情况 ---
        // 如果 children 传进来的是一个单 VNode，我们为了渲染器好处理，
        // 最好统一将其转为数组结构，并标记为 ARRAY_CHILDREN
        children = [children]
        shapeFlag |= shapeFlags.ARRAY_CHILDREN
    }

    return {
        type,
        props,
        children,
        shapeFlag,
        el: null,
        anchor: null,
        key: props && props.key,
        component: null
    }
}

export function normolizeVnode(result) {
    if (isArray(result)) {
        return h(Fragment, null, result) // 如果是数组,我们就给它添加一个虚拟的根节点,确保是单独的节点结构
    }
    if (isObject(result)) {
        return result
    }
    return h(Text, null, result.toString()) // 数字和字符串类型的话,就直接返回
}