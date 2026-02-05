import { capitalize } from "@/utils"
import { NodeTypes, ElementTypes } from "./ast"

export function generate(ast) {
    return traverseNode(ast)
}

function traverseNode(node, parent) {
    switch (node.type) {
        case NodeTypes.ROOT:
            if (node.children.length === 1) {
                return traverseNode(node.children[0], node)
            }
            const result = traverseChildren(node)
            return result
            break
        case NodeTypes.ELEMENT:
            return resloveElementAstVnode(node, parent)
            break
        case NodeTypes.INTERPOLATION:
            return createInterPolationVnode(node)
            break
        case NodeTypes.TEXT:
            return createTextVnode(node)
            break
    }
}

function createTextVnode(node) {
    const child = creatText(node)
    return `h(Text, null, ${child})`
}

function createInterPolationVnode(node) {
    const child = creatText(node.content)
    return `h(Text, null, ${child})` // 这个不能包引号,因为它是需要到作用域去寻找的变量名
}

function creatText({ content, isStatic = true } = {}) { // 给默认参数,防止没有isStatic和传进来的值是underfined的情况
    return isStatic ? JSON.stringify(content) : content
}

function resloveElementAstVnode(node, parent) {
    const ifNode = pluck(node.directives, 'if') || pluck(node.directives, 'else-if');
    const forNode = pluck(node.directives, 'for')
    if (ifNode) {
        const { exp } = ifNode
        const { children } = parent
        let condition = exp.content
        let consequent = resloveElementAstVnode(node, parent)
        let alternate
        let i = children.findIndex((child) => child === node) + 1;
        for (; i < children.length; i++) {
            const sibling = children[i];
            // <div v-if="ok"/> <p v-else-if="no"/> <span v-else/>
            // 为了处理上面的例子，需要将空节点删除
            // 也因此，才需要用上for循环
            if (sibling.type === NodeTypes.TEXT && !sibling.content.trim()) {
                children.splice(i, 1);
                i--;
                continue;
            }
            if (
                sibling.type === NodeTypes.ELEMENT &&
                (pluck(sibling.directives, 'else') ||
                    // else-if 既是上一个条件语句的 alternate，又是新语句的 condition
                    // 因此pluck时不删除指令，下一次循环时当作ifNode处理
                    pluck(sibling.directives, 'else-if', false))
            ) {
                alternate = resloveElementAstVnode(sibling, parent);
                children.splice(i, 1);
            }
            // 只用向前寻找一个相临的元素，因此for循环到这里可以立即退出
            break;
        }
        return `${condition} ? ${consequent} : ${alternate || createTextVnode()}`
    }
    if (forNode) {
        const { exp } = forNode
        const [args, source] = exp.content.split(/\sin\s|\sof\s/)
        return `h(Fragment, null, renderList(${source.trim()}, ${args.trim()} => ${resloveElementAstVnode(node, parent)}))` // 因为我们前面处理过了,所以这里得到的就是删掉这些节点后的结构
    }
    return createElementVnode(node)
}

function createElementVnode(node) {
    const tag = node.tagType === ElementTypes.ELEMENT
        ? `"${node.tag}"`
        : `resolveComponent("${node.tag}")`
    const propArr = createPropArr(node)
    const propStr = propArr.length ? `{${propArr.join(', ')}}` : null
    const { children, directives } = node
    const vModel = pluck(directives, 'model')
    if (vModel) {
        node.directives.push(
            {
                type: NodeTypes.DIRECTIVE,
                name: 'bind',
                exp: vModel.exp,
                arg: {
                    type: NodeTypes.SIMPLE_EXPRESSION,
                    content: 'value',
                    isStatic: true,
                }, // 表达式节点
            },
            {
                type: NodeTypes.DIRECTIVE,
                name: 'on',
                exp: {
                    type: NodeTypes.SIMPLE_EXPRESSION,
                    content: `($event) => ${vModel.exp.content} = $event.target.value`,
                    isStatic: false,
                }, // 表达式节点
                arg: {
                    type: NodeTypes.SIMPLE_EXPRESSION,
                    content: 'input',
                    isStatic: true,
                }, // 表达式节点
            }
        );
    }
    if (!children.length) {
        if (propStr === null) {
            return `h(${tag})`
        }
        return `h(${tag}, ${propStr})`
    }
    let childrenStr = traverseChildren(node)
    if (children[0].type === NodeTypes.ELEMENT) {
        childrenStr = `[${childrenStr}]`;
    }
    return `h(${tag}, ${propStr}, ${childrenStr})`
}

function createPropArr(node) {
    const { props, directives } = node;
    return [
        ...props.map((prop) => `${prop.name}: ${creatText(prop.value)}`),
        ...directives.map((dir) => {
            switch (dir.name) {
                case 'bind':
                    return `${dir.arg.content}: ${creatText(dir.exp)}`
                case 'on':
                    const eventName = `on${capitalize(dir.arg.content)}`
                    let exp = dir.exp.content
                    if (/\([^)]*?\)$/.test(exp) && !exp.includes('=>')) { // 如果有括号结尾并且不包括箭头符号
                        exp = `$event => (${exp})`
                    }
                    return `${eventName}: ${exp}`
                case 'html':
                    return `innerHTML: ${creatText(dir.exp)}`
                default:
                    return `${dir.name}: ${creatText(dir.exp)}`
            }
        }),
    ]
}

function traverseChildren(node) {
    const { children } = node
    if (children.length === 1) {
        const child = children[0]
        if (child.type === NodeTypes.TEXT) {
            return creatText(child)
        }
        if (child.type === NodeTypes.INTERPOLATION) {
            return createInterPolationVnode(child)
        }
    }
    const results = []
    for (let i = 0; i < children.length; i++) {
        const child = children[i]
        const result = traverseNode(child, node) // 递归处理子节点
        results.push(result)
    }
    return `[${results.join(', ')}]`
}

function pluck(directives, name, remove = true) {
    // 1. 使用严格相等比较，并确保有返回值
    const index = directives.findIndex(dir => dir.name === name);

    if (index === -1) return null;

    const dir = directives[index];
    // 2. 只有找到了且明确要求 remove 时才删除
    if (remove) {
        directives.splice(index, 1);
    }
    return dir;
}