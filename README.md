# Codex Wiki Knowledge Base

一个面向 Codex 的轻量个人知识库模板：Markdown 源数据、中文目录、入库 skill、微信到 Codex 的入库桥接。

使用方式：

1. 下载或克隆本仓库。
2. 打开 Codex。
3. 对 Codex 说：`请阅读 一键部署.md，并按文档完成部署。`

项目会创建 `个人知识库/`，安装两个 skill，并配置微信接入 Codex。

## 两个 Skill

- `knowledge-ingest`：用 `入库：...`、`记录一下：...`、`存到知识库：...` 保存内容到本地知识库。
- `wechat-codex-login`：用 `微信登陆`、`微信接入 Codex`、`生成微信二维码` 重启微信桥接并扫码登录。

## 目录

```text
templates/个人知识库/   知识库空模板
skills/                 Codex skills
bridge/                 微信到 Codex 桥接项目
scripts/                少量自动化部署脚本
一键部署.md             给 Codex 看的部署流程
```
