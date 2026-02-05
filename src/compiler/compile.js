import { NodeTypes } from "./ast";
import { generate } from "./codegen";
import { parse } from "./parse";

export function compile(template) {
    const ast = parse(template)
    const code = generate(ast)
    return `with(ctx) { return ${code} }` // 解决找不到ctx的问题
}

