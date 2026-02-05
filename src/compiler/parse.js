import { NodeTypes, ElementTypes, createRoot } from "./ast";
import { isNativeTag, isVoidTag } from "./index";
import { camelize } from "@/utils";

export function parse(content) {
    const context = createParserContext(content)
    const children = parseChildren(context)
    return createRoot(children) // 保证是一个单一根节点
}

function createParserContext(content) {
    return {
        options: {
            delimiters: ['{{', '}}'],
            isNativeTag,
            isVoidTag
        },
        source: content
    }
}

function parseChildren(context) {
    let nodes = [] // 真正返回的ast结构
    while (!isEnd(context)) {
        const s = context.source
        let node
        if (s.startsWith(context.options.delimiters[0])) { // 插值节点
            node = parseInterpolation(context)
        } else if (s[0] === '<') { // 元素节点,同时属性节点什么的放到这个节点的子分支里面判断
            node = parseElement(context)
        } else { // 文本节点
            node = parseText(context)
        }
        nodes.push(node)
    }
    let removedWhitespaces = false
    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (node.type === NodeTypes.TEXT) {
            // 如果文本包含非空白字符，则压缩空格
            if (/[^\t\r\f\n ]/.test(node.content)) {
                node.content = node.content.replace(/[\t\r\f\n ]+/g, ' ');
            } else {
                // 处理纯空白节点：如果前后都是元素节点且包含换行，则删除该空白节点
                const prev = nodes[i - 1];
                const next = nodes[i + 1];
                if (!prev || !next || (prev.type === NodeTypes.ELEMENT && next.type === NodeTypes.ELEMENT && /[\r\n]/.test(node.content))) {
                    // 删除逻辑
                    nodes[i] = null
                    removedWhitespaces = true
                } else {
                    node.content = ' ';
                }
            }
        }
    }
    if (removedWhitespaces) {
        nodes = nodes.filter(node => {
            return node != null
        })
    }
    return nodes
}

function parseInterpolation(context) {
    const [open, close] = context.options.delimiters
    advanceBy(context, open.length) // 先去{{
    const closeIndex = context.source.indexOf(close)
    const content = parseTetxData(context, closeIndex).trim()
    advanceBy(context, close.length) // 最后去}}
    return {
        type: NodeTypes.INTERPOLATION, // 这是一个插值节点
        content: {
            type: NodeTypes.SIMPLE_EXPRESSION, // 插值内部是一个表达式节点
            content,
            isStatic: false, // 表达式是动态的，所以为 false
        }, // 表达式节点
    }
}

function parseElement(context) {
    const element = parseTag(context)
    if (element.isSelfClosing || context.options.isVoidTag(element.tag)) { // 如果是自闭合,直接返回
        return element
    }
    element.children = parseChildren(context)
    parseTag(context) // 最后的标签不用添加,只要处理
    return element
}

function parseTag(context) {
    // 1. 使用正则匹配标签名（兼容开始标签 <div 和结束标签 </div）
    const match = /^<\/?([a-z][^\t\r\n\f />]*)/i.exec(context.source);
    // 2. 提取匹配到的标签名（捕获组 1）
    const tag = match[1];
    // 3. 消耗掉已经解析过的标签字符，推进解析器的位置
    advanceBy(context, match[0].length);
    advanceSpaces(context) // 吃掉空格
    const { props, directives } = parseAttributes(context)
    const isSelfClosing = context.source.startsWith('/>')
    advanceBy(context, isSelfClosing ? 2 : 1)
    const tagType = isComponent(tag, context) ? ElementTypes.COMPONENT : ElementTypes.ELEMENT

    return {
        type: NodeTypes.ELEMENT,
        tag, // 标签名
        tagType, // 是组件还是原生元素
        props, // 属性节点数组
        directives, // 指令数组
        isSelfClosing, // 是否是自闭合标签
        children: [],
    };
}

function parseAttributes(context) {
    const props = []
    const directives = []
    while (context.source.length && !(context.source.startsWith('>') || context.source.startsWith('/>'))) { // 没有到闭合的结尾就不会停止
        let attr = parseAttribute(context)
        if (attr.type === NodeTypes.DIRECTIVE) {
            directives.push(attr)
        } else {
            props.push(attr)
        }
    }
    return {
        props,
        directives
    }
}

function parseAttribute(context) {
    const match = /^[^\t\r\n\f />][^\t\r\n\f />=]*/.exec(context.source);
    const name = match[0];
    advanceBy(context, name.length) // 先把名字空格吃掉
    advanceSpaces(context)
    let value
    if (context.source.startsWith('=')) {
        advanceBy(context, 1)
        advanceSpaces(context)
        value = parseAttributeValue(context)
        advanceSpaces(context)
    }
    if (name.startsWith("v-") || name.startsWith(':') || name.startsWith('@')) { // 是指令
        let dirName, argContent
        if (name[0] === ':') {
            dirName = 'bind'
            argContent = name.slice(1)
        } else if (name[0] === '@') {
            dirName = 'on'
            argContent = name.slice(1)
        } else if (name.startsWith("v-")) {
            [dirName, argContent] = name.slice(2).split(':')
        }
        return {
            type: NodeTypes.DIRECTIVE,
            name: dirName,
            exp: value && {
                type: NodeTypes.SIMPLE_EXPRESSION,
                content: value,
                isStatic: false,
            }, // 表达式节点
            arg: argContent && {
                type: NodeTypes.SIMPLE_EXPRESSION,
                content: camelize(argContent),
                isStatic: true,
            } // 表达式节点
        }
    }
    return { // 如果不是指令,直接返回
        type: NodeTypes.ATTRIBUTE,
        name,
        value: value && {
            type: NodeTypes.TEXT,
            content: value
        }
    }
}

function parseAttributeValue(context) {
    const quote = context.source[0]
    advanceBy(context, 1)
    const endIndex = context.source.indexOf(quote)
    const content = parseTetxData(context, endIndex)
    advanceBy(context, 1)
    return content
}

function parseText(context) { // 有缺陷
    const endTokens = ['<', context.options.delimiters[0]]
    let endIndex = context.source.length // 最末尾
    for (let i = 0; i < endTokens.length; i++) { // 比较3种情况,看谁最短
        let index = context.source.indexOf(endTokens[i], 1)
        if (index !== -1 && endIndex > index) {
            endIndex = index;
        }
    }
    const content = parseTetxData(context, endIndex) // 开始截context
    return {
        type: NodeTypes.TEXT,
        content
    }
}

function parseTetxData(context, endIndex) {
    const content = context.source.slice(0, endIndex)
    advanceBy(context, endIndex)
    return content
}
function isEnd(context) {
    const s = context.source
    return s.startsWith('</') || !s // 遇到</div>或者字符串为空的情况就该结束了
}

function isComponent(tag, context) {
    return !context.options.isNativeTag(tag)
}

function advanceBy(context, numberOfCharacters) {
    context.source = context.source.slice(numberOfCharacters)
}

function advanceSpaces(context) {
    // 正则匹配：以空格、制表符(\t)、回车(\r)、换行(\n)、换页(\f)开头的字符
    const match = /^[\t\r\n\f ]+/.exec(context.source);
    if (match) {
        // 如果匹配到了空格，调用 advanceBy 移动解析指针
        // 指针移动的长度就是匹配到的空白字符的长度
        advanceBy(context, match[0].length);
    }
}