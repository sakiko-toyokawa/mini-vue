export function isObject(target) {
    return typeof target === 'object' && target != null
}

export function hasChanged(oldValue, newValue) {
    return oldValue !== newValue && !(Number.isNaN(oldValue) && Number.isNaN(newValue)) // 如果两者不等并且都不等于NAN,就不相等
}

export function isArray(target) {
    return Array.isArray(target)
}

export function isFunction(target) {
    return typeof target === 'function'
}

export function isString(target) {
    return typeof target === 'string'
}

export function isNumber(target) {
    return typeof target === 'number'
}

export function isBoolean(target) {
    return typeof target === 'boolean'
}

export function camelize(str) {
    return str.replace(/-(\w)/g, (_, c) => (c ? c.toUpperCase() : ''));
}

export function capitalize(name) {
    return name[0].toUpperCase() + name.slice(1)
}