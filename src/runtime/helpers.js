import { isArray, isNumber, isObject, isString } from "@/utils";

export function renderList(source, renderItems) {
    const nodes = []
    if (isNumber(source)) {
        for (let i = 0; i < source; i++) {
            nodes.push(renderItems(i + 1, i))
        }
    } else if (isArray(source) || isString(source)) {
        for (let i = 0; i < source.length; i++) {
            nodes.push(renderItems(source[i], i))
        }
    } else if (isObject(source)) {
        const keys = Object.keys(source)
        keys.forEach((key, index) => {
            nodes.push(renderItems(source[key], key, index))
        })
    }
    return nodes
}