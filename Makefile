SHELL := /bin/bash

NPM ?= npm
CODE ?= code
EXTENSION_ID := onewesong.codex-chat-preview
VSIX := $(shell node -p "require('./package.json').name + '-' + require('./package.json').version + '.vsix'")

.PHONY: help install-deps compile typecheck test render package install uninstall status clean

help:
	@echo "Codex Chat Preview"
	@echo ""
	@echo "可用命令："
	@echo "  make install       构建 VSIX 并安装到当前 VS Code 环境"
	@echo "  make package       构建 VSIX 安装包"
	@echo "  make compile       编译扩展和 Webview"
	@echo "  make test          运行解析器测试"
	@echo "  make render FILE=  启动本地 Web 预览并渲染指定 JSONL"
	@echo "  make typecheck     执行 TypeScript 类型检查"
	@echo "  make uninstall     从当前 VS Code 环境卸载扩展"
	@echo "  make status        查看扩展是否已安装"

install-deps:
	$(NPM) install

compile:
	$(NPM) run compile

typecheck:
	$(NPM) run typecheck

test:
	$(NPM) test

render:
	@test -n "$(FILE)" || { echo "请指定 FILE，例如：make render FILE=/path/to/session.jsonl" >&2; exit 1; }
	$(NPM) run render-web -- "$(FILE)" $(if $(PORT),--port "$(PORT)",)

package:
	$(NPM) run package

install: package
	@test -f "$(VSIX)" || { echo "未找到 VSIX 文件：$(VSIX)" >&2; exit 1; }
	$(CODE) --install-extension "$(VSIX)" --force

uninstall:
	$(CODE) --uninstall-extension "$(EXTENSION_ID)"

status:
	@if $(CODE) --list-extensions | grep -Fxq "$(EXTENSION_ID)"; then \
		echo "已安装：$(EXTENSION_ID)"; \
	else \
		echo "未安装：$(EXTENSION_ID)"; \
	fi

clean:
	rm -rf dist *.vsix
