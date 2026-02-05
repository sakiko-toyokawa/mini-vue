import { isFunction } from "@/utils";
import { effect, track, trigger } from "./effect";

export function computed(getterOrFuction) {
    let getter, setter
    if (isFunction(getterOrFuction)) {
        getter = getterOrFuction
        setter = () => { }
    } else {
        getter = getterOrFuction.get
        setter = getterOrFuction.set
    }
    return new computedImpl(getter, setter)
}

class computedImpl {
    constructor(getter, setter) {
        this._value = undefined
        this._setter = setter
        this._dirty = true;
        this.effect = effect(getter, {
            lazy: true,
            scheduler: () => {
                this._dirty = true
                trigger(this, 'value')
            }
        }) // 相当于里面的effectFn
    }

    get value() {
        if (this._dirty === true) {
            this._value = this.effect() // 由于这个effect的返回值就是我们想要的计算属性,所以把东西存到_value里面,effectFn()可以计算依赖,同时它的返回值是我们想要的属性
            this._dirty = false // 更新完毕
            track(this, 'value') // 更新一下computed的存储
        }
        return this._value
    }

    set value(newValue) {
        this._setter(newValue)
    }
}