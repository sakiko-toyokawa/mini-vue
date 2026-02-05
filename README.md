# Mini-Vue

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Vue Version](https://img.shields.io/badge/vue-3.x-green.svg)

`mini-vue` 是一个旨在通过“最小实现”来探索 **Vue 3** 内部原理的学习型项目。它将 Vue 3 的核心逻辑（响应式、运行时、编译器）进行了抽丝剥茧，用最精简的代码实现最核心的功能。

## 🚀 项目目标
本项目不追求功能的完备性，而是专注于**核心链路**的打通。通过手写代码，深入理解：
- **数据驱动更新**：响应式系统如何追踪变化。
- **虚拟 DOM**：如何将抽象的 VNode 渲染为真实的 DOM。
- **模板编译**：Vue 如何将 HTML 字符串转换成高效的渲染函数。

---

## 📦 模块划分

项目参考了 Vue 3 的 **Monorepo** 架构，将功能解耦为以下几个核心子包：

| 模块 | 说明 | 核心 API / 逻辑 |
| :--- | :--- | :--- |
| **reactivity** | 响应式系统 | `reactive`, `effect`, `ref`, `computed`, `track/trigger` |
| **runtime-core** | 运行时核心 | `h`, `vnode`, 组件生命周期, 渲染流程控制, **Diff 算法** |
| **runtime-dom** | 平台相关渲染 | 针对浏览器的 DOM 操作（如 `querySelector`, `insert`, `patchProps`） |
| **compiler-core** | 编译器核心 | `baseParse`, `transform`, `generate` (代码生成) |

---

## ✨ 已实现特性

### 1. 响应式系统 (Reactivity)
- [x] 基于 **Proxy** 的响应式对象创建。
- [x] 自动依赖收集 (`track`) 与 触发更新 (`trigger`)。
- [x] 支持嵌套的 `effect`。
- [x] `ref` 及其脱 ref (`proxyRefs`) 逻辑实现。

### 2. 运行时核心 (Runtime)
- [x] 支持组件类型和普通元素类型的 VNode。
- [x] 属性 (Props) 传递与事件绑定。
- [x] 组件代理对象 (`this` 指向处理)。
- [x] **高效 Diff 算法**：实现双端对比及最长递增子序列算法（针对 key 优化）。

### 3. 编译器 (Compiler)
- [x] 解析 HTML 模板并生成 AST（抽象语法树）。
- [x] 插件化转换机制 (`transform`)。
- [x] **指令解析**：如 `v-model` 转换为 `v-bind:value` 与 `v-on:input`（参考下图实现）。

---

