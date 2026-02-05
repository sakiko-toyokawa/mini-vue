const queue = []
let isFlashing = false
const resolvedPromise = Promise.resolve()
let currentFlashPromise = null

export function nextTick(fn) {
    const p = currentFlashPromise || resolvedPromise
    return fn ? p.then(fn) : p
}

export function queueJob(job) { // 这个job实际上就是effectFn,也就是update函数
    if (!queue.length || !queue.includes(job)) {
        queue.push(job)
        queueFlash()
    } // 去重
}

function queueFlash() {
    if (!isFlashing) {
        isFlashing = true
        currentFlashPromise = resolvedPromise.then(() => {
            flashJobs()
        })
    }
}

function flashJobs() {
    try {
        for (let i = 0; i < queue.length; i++) {
            const job = queue[i]
            job()
        }
    } finally {
        isFlashing = false
        queue.length = 0
        currentFlashPromise = null
    }
}