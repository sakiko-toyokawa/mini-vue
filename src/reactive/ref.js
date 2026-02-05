import { hasChanged, isObject } from "@/utils"
import { reactive } from "./reactive"
import { track, trigger } from "./effect"

export function ref(value) {
    if (isRef(value)) {
        return value
    }
    return new RefImpl(value)
}

export function isRef(value) {
    return !!(value && value.__isRef)
}

class RefImpl {
    constructor(value) {
        this.__isRef = true
        this._value = convert(value) //如果是基本属性,就原样返回,否则需要包装一下
    }

    get value() { // 由于它本身就是一个ref的target,所以我们需要的存储对象就是this.value这个键值对和它的deps
        track(this, 'value')
        return this._value
    }

    set value(newValue) {
        if (hasChanged(this._value, newValue)) {
            this._value = convert(newValue)
            trigger(this, 'value')
        }
    }
}

function convert(value) {
    return isObject(value) ? reactive(value) : value
}