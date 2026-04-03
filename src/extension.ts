import * as vscode from 'vscode';

let decorationType: vscode.TextEditorDecorationType | undefined;

export function activate(context: vscode.ExtensionContext) {
    console.log('✅ wing-studo-tips 插件已激活');

    // 1. 创建 GitLens 同款行尾装饰器（核心样式）
    decorationType = vscode.window.createTextEditorDecorationType({
        isWholeLine: true,
        dark: {
            after: {
                contentText: 'Calls: 1 | Selfinst: 280 | SelfCycle: 380 | Cycles: 11.48%',
                color: '#858585', // GitLens 标准灰色
                margin: '0 0 0 20px' // 代码和提示之间的间距
            }
        },
        light: {
            after: {
                contentText: 'Calls: 1 | Selfinst: 280 | SelfCycle: 380 | Cycles: 11.48%',
                color: '#6a6a6a',
                margin: '0 0 0 20px'
            }
        }
    });

    // 2. 把装饰器加入插件生命周期（必须，否则不渲染）
    context.subscriptions.push(decorationType);

    // 3. 核心：只在 .c 文件显示装饰
    const updateEditorDecorations = () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor || !decorationType) return;

        // 仅对 .c 文件生效
        if (editor.document.languageId === 'c') {
            // 给第0行（函数行）加装饰
            const decorations: vscode.DecorationOptions[] = [
                {
                    range: new vscode.Range(0, 0, 0, 0),
                    renderOptions: {
                        after: {
                            contentText: 'Calls: 1 | Selfinst: 280 | SelfCycle: 380 | Cycles: 11.48%'
                        }
                    }
                }
            ];
            editor.setDecorations(decorationType, decorations);
        } else {
            // 非 .c 文件清空装饰
            editor.setDecorations(decorationType, []);
        }
    };

    // 4. 初始化：打开插件时立即渲染
    updateEditorDecorations();

    // 5. 监听编辑器切换（打开新文件/切换标签）
    vscode.window.onDidChangeActiveTextEditor(
        () => updateEditorDecorations(),
        null,
        context.subscriptions
    );

    // 6. 监听文件编辑（修改后刷新装饰）
    vscode.workspace.onDidChangeTextDocument(
        () => updateEditorDecorations(),
        null,
        context.subscriptions
    );

    // 保留你原来的 helloWorld 命令
    const disposable = vscode.commands.registerCommand('wing-studo-tips.helloWorld', () => {
        vscode.window.showInformationMessage('Hello World from wing-studo-tips!');
    });
    context.subscriptions.push(disposable);
}

export function deactivate() {
    if (decorationType) {
        decorationType.dispose();
    }
}