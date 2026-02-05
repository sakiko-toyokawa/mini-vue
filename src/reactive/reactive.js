import { hasChanged, isArray, isObject } from "@/utils";
import { track, trigger } from "./effect";

const proxyMap = new WeakMap() //处理重复代理

export function reactive(target) {
    if (!isObject(target)) {
        return target
    }

    if (isReactive(target)) { //防止多层代理
        return target
    }

    if (proxyMap.has(target)) { //有直接拿
        return proxyMap.get(target)
    }

    const handler = {
        get(target, key, receiver) {
            if (key === '__isReactive') { //避免真实挂载,直接在拦截器里面判断(只要进入到这个分支的就肯定是reactive的了)
                return true
            }
            track(target, key) // 告诉我存储的targetMap是那个target的那个key发生变化
            let res = Reflect.get(target, key, receiver)
            return isObject(res) ? reactive(res) : res //懒代理
        },

        set(target, key, newValue, receiver) {
            const oldValue = target[key]
            let oldLength = target.length
            const result = Reflect.set(target, key, newValue, receiver)
            if (hasChanged(oldValue, newValue)) { //只有真的改变了,才会触发trigger
                trigger(target, key)
                if (isArray(target) && hasChanged(oldLength, target.length)) { //手动添加关于length的变化,因为lengthg会被get收集,但是不会显式的触发set,所以要手动触发
                    trigger(target, 'length')
                }
            }
            return result
        }
    }

    const proxy = new Proxy(target, handler) //proxy 是拦截器,用于检测属性和依赖的改变,然后通知track和trigger函数

    proxyMap.set(target, proxy)

    return proxy
}

export function isReactive(target) { //处理嵌套代理
    return !!(target && target.__isReactive)
}