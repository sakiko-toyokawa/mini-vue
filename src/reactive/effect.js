let activeEffect  // 全局变量收集副作用函数
const effectStack = [] //通过事件栈来维护副作用函数,防止effect嵌套导致失效

export function effect(fn, options = {}) {
    const effectFn = () => {
        try {
            activeEffect = effectFn
            effectStack.push(activeEffect)
            return fn()
        } finally {
            effectStack.pop()
            activeEffect = effectStack[effectStack.length - 1] || null //引入了环境恢复的机制,当子effect执行完成的时候,我们弹出而不是覆盖
        }
    }
    if (!options.lazy) {
        effectFn()
    }
    effectFn.scheduler = options.scheduler
    return effectFn // 把里面的这个effectFn传出去了
}

const targetMap = new WeakMap() // 结构: target -> key -> dep

// track和trigger的本质就是对一个例如user.id的对象进行依赖收集,不管是ref还是reactive,都是把这个对象本身进行收集和记录,然后在拦截器起作用的时候触发依赖
// 至于我们const a = reactive()和ref() 的a,则是一个指向proxy的引用,和里面的内容是一样的

export function track(target, key) { // 这个东西只有在进行effect函数的时候才会进行依赖收集
    if (!activeEffect) return
    let desMap = targetMap.get(target)
    if (!desMap) {
        desMap = new Map()
        targetMap.set(target, desMap)
    }
    let dep = desMap.get(key)
    if (!dep) {
        dep = new Set()
        desMap.set(key, dep)
    }
    dep.add(activeEffect) // 相当于把原来class dep 的活直接交给track函数来进行依赖收集
}

export function trigger(target, key) {
    const desMap = targetMap.get(target)
    if (!desMap) return
    const deps = desMap.get(key)
    if (!deps) return
    deps.forEach(effect => {
        if (effect.scheduler) { // 如果有scheduler函数,就只运行scheduler函数
            effect.scheduler(effect)
        } else {
            effect()
        }
    })
}