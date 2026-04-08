import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

let decorationType: vscode.TextEditorDecorationType | undefined;

export function activate(context: vscode.ExtensionContext) {
    console.log('✅ wing-studio-tips 插件已激活');

    // 行尾装饰样式（GitLens同款）
    decorationType = vscode.window.createTextEditorDecorationType({
        isWholeLine: true,
        dark: {
            after: {
                color: '#858585',
                margin: '0 0 0 20px'
            }
        },
        light: {
            after: {
                color: '#6a6a6a',
                margin: '0 0 0 20px'
            }
        }
    });

    context.subscriptions.push(decorationType);

    // 解析 codesize 文件 → 返回 Map<文件路径:行号, size>
    const parseCodeSizeFile = (sizeFilePath: string) => {
        const sizeMap = new Map<string, string>();
        try {
            if (!fs.existsSync(sizeFilePath)) return sizeMap;

            const content = fs.readFileSync(sizeFilePath, 'utf8');
            const lines = content.split('\n');
            const regex = /(.+\.(c|h)):(\d+)/;

            for (const line of lines) {
                const trimLine = line.trim();
                if (!trimLine || trimLine.includes('----') || trimLine.includes('Function')) continue;

                const parts = line.split(/\s+/).filter(Boolean);
                if (parts.length < 5) continue;

                const size = parts[2];
                const filePart = parts[parts.length - 1];
                const match = filePart.match(regex);

                if (match) {
                    const key = `${match[1]}:${match[3]}`;
                    sizeMap.set(key, size);
                }
            }
        } catch (err) {}
        return sizeMap;
    };

    /**
     * 按 \t 制表符精准解析 function.prof 文件
     */
    const parseProfFile = (profPath: string, sizeMap: Map<string, string>, currentFileFullPath: string) => {
        const lineInfoMap = new Map<number, string>();
        try {
            if (!fs.existsSync(profPath)) return lineInfoMap;

            const content = fs.readFileSync(profPath, 'utf8');
            const lines = content.split('\n');

            for (const line of lines) {
                const trimLine = line.trim();
                if (!trimLine) continue;

                const columns = line.split('\t').map(col => col.trim()).filter(Boolean);
                if (columns.length < 7) continue;

                const funcName  = columns[1];
                const calls     = columns[2];
                const selfinst  = columns[3];
                const selfCycle = columns[4];
                const percent   = columns[5];
                const fileLine  = columns[6];

                // 匹配 .c .h
                const fileMatch = fileLine.match(/(.+\.(c|h)):(\d+)/);
                if (!fileMatch) continue;

                const profFilePath = fileMatch[1];
                const profLineNum = parseInt(fileMatch[3], 10);
                if (isNaN(profLineNum)) continue;

                if (currentFileFullPath.endsWith(profFilePath)) {
                    const sizeKey = `${profFilePath}:${profLineNum}`;
                    const codeSize = sizeMap.get(sizeKey) || 'N/A';

                    // 🔥 最终显示：加入了 CodeSize
                    const contentText =codeSize === 'N/A'? `Calls: ${calls} | Selfinst: ${selfinst} | SelfCycle: ${selfCycle} | Cycles: ${percent}`: `Calls: ${calls} | Selfinst: ${selfinst} | SelfCycle: ${selfCycle} | Cycles: ${percent} | Size: ${codeSize}`;
                    lineInfoMap.set(profLineNum - 2, contentText);
                }
            }
        } catch (err) {
            console.error('❌ 解析 prof 文件失败:', err);
        }
        return lineInfoMap;
    };

    /**
     * 刷新装饰
     */
    const updateDecorations = () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor || !decorationType) return;
        const doc = editor.document;
        const langId = doc.languageId;
        const fileName = path.basename(doc.uri.fsPath);
        const isSupported = langId === 'c' || fileName.endsWith('.h');
        if (!isSupported) {
            editor.setDecorations(decorationType, []);
            return;
        }

        try {
            const currentFilePath = doc.uri.fsPath;
            const workspaceFolder = vscode.workspace.getWorkspaceFolder(doc.uri);
            if (!workspaceFolder) return;

            const rootPath = workspaceFolder.uri.fsPath;
            const relativePath = path.relative(rootPath, currentFilePath);
            const projectName = relativePath.split(path.sep)[0];

            // 同一个 output 目录读取两个文件
            const outputDir = path.join(rootPath, projectName, 'output');
            const profFilePath = path.join(outputDir, 'function.prof');
            const sizeFilePath = path.join(outputDir, 'codesize.prof');

            // 先读 codesize
            const sizeMap = parseCodeSizeFile(sizeFilePath);
            // 再读 prof，把 size 传入
            const lineMap = parseProfFile(profFilePath, sizeMap, currentFilePath);

            const decorations: vscode.DecorationOptions[] = [];
            lineMap.forEach((text, line) => {
                decorations.push({
                    range: new vscode.Range(line, 0, line, 0),
                    renderOptions: { after: { contentText: text } }
                });
            });

            editor.setDecorations(decorationType, decorations);
        } catch (err) {
            console.error('❌ 渲染装饰失败:', err);
        }
    };

    updateDecorations();
    vscode.window.onDidChangeActiveTextEditor(updateDecorations, null, context.subscriptions);
    vscode.workspace.onDidChangeTextDocument(updateDecorations, null, context.subscriptions);
}

export function deactivate() {
    decorationType?.dispose();
}