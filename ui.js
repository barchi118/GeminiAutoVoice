// ============================================================================
// Gemini Auto-Reader: UI管理 (ui.js)
// ============================================================================

window.isAutoMode = true;
window.isPaused = false;

function createUI() {
    const container = document.createElement('div');
    container.id = 'gemini-auto-reader-ui';
    container.style.cssText = `
        position: fixed;
        bottom: 24px;
        right: 24px;
        background: #ffffff;
        border: 1px solid #e0e0e0;
        border-radius: 12px;
        padding: 12px;
        z-index: 99999;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        display: flex;
        gap: 8px;
        align-items: center;
        font-family: sans-serif;
    `;

    // ▼ Auto ON/OFF ボタン
    const autoBtn = document.createElement('button');
    autoBtn.innerText = 'Auto: ON';
    autoBtn.style.cssText = 'background: #4CAF50; color: white; border: none; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-weight: bold;';
    autoBtn.onclick = () => {
        window.isAutoMode = !window.isAutoMode;
        autoBtn.innerText = window.isAutoMode ? 'Auto: ON' : 'Auto: OFF';
        autoBtn.style.background = window.isAutoMode ? '#4CAF50' : '#F44336';
    };

    // ▼ 一時停止 / 再開 ボタン
    const pauseBtn = document.createElement('button');
    pauseBtn.innerText = '一時停止';
    pauseBtn.style.cssText = 'background: #2196F3; color: white; border: none; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-weight: bold;';
    pauseBtn.onclick = () => {
        if (window.speechSynthesis.speaking || window.speechSynthesis.paused) {
            if (window.isPaused) {
                window.speechSynthesis.resume();
                pauseBtn.innerText = '一時停止';
                pauseBtn.style.background = '#2196F3'; // 青に戻す
            } else {
                window.speechSynthesis.pause();
                pauseBtn.innerText = '再開';
                pauseBtn.style.background = '#FF9800'; // オレンジにする
            }
            window.isPaused = !window.isPaused;
        }
    };

    // ▼ content.js から呼び出せるようにリセット関数をグローバルに登録
    window.resetPauseButton = () => {
        if (window.isPaused) {
            window.isPaused = false;
            pauseBtn.innerText = '一時停止';
            pauseBtn.style.background = '#2196F3';
        }
    };

    container.appendChild(autoBtn);
    container.appendChild(pauseBtn);
    // stopBtn は削除しました
    document.body.appendChild(container);
}

// スクリプト読み込み時にUIを生成
createUI();