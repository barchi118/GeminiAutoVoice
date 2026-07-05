// ============================================================================
// Gemini Auto-Reader: 最終形態（UI監視 ＆ 爆速読み上げハック版）
// ============================================================================

let isGenerating = false;    // Geminiが回答を生成中かどうかを判定するフラグ
window.lastReadText = "";    // 前回読み上げたテキスト（重複読み上げ防止用）
window.utterances = [];      // ガベージコレクション(GC)による音声停止バグを防ぐための保持配列

// ----------------------------------------------------------------------------
// 1. 初期化処理：音声エンジンの強制スタンバイ
// ブラウザ特有の「最初の1回目が読まれない」バグを防ぐため、
// ページ読み込みから1秒後に無音のダミー音声を再生してエンジンを叩き起こす。
// ----------------------------------------------------------------------------
setTimeout(() => {
    const wakeUpUtterance = new SpeechSynthesisUtterance("");
    wakeUpUtterance.volume = 0; // 無音
    window.speechSynthesis.speak(wakeUpUtterance);
    console.log("[デバッグ] 音声エンジンをスタンバイしました");
}, 1000);

// ----------------------------------------------------------------------------
// 2. 音声取得処理：高速読み上げに耐えうる「ローカル音声」を厳選
// Googleのオンライン音声は速度を変更するとエラーになるため除外する。
// ----------------------------------------------------------------------------
function getJapaneseVoice() {
    const voices = window.speechSynthesis.getVoices();

    // 優先度1: Windows標準のローカル音声（Microsoft Nanami, Harukaなど）
    let voice = voices.find(v => v.name.includes('Microsoft') && v.lang.includes('ja'));

    // 優先度2: Mac標準のローカル音声（Kyokoなど）
    if (!voice) {
        voice = voices.find(v => (v.name === 'Kyoko' || v.name === 'Otoya') && v.lang.includes('ja'));
    }

    // 優先度3: 上記以外で、名前に「Google」が含まれていない日本語音声
    if (!voice) {
        voice = voices.find(v => v.lang.includes('ja') && !v.name.includes('Google'));
    }

    return voice;
}

// ----------------------------------------------------------------------------
// 3. 読み上げ実行処理：速度ハックとGC対策
// ----------------------------------------------------------------------------
// ▼ 読み上げ実行処理：速度ハックとGC対策
function speakText(text) {
    // 進行中の読み上げがあればキャンセルして新しく始める
    window.speechSynthesis.cancel();

    // ★ 新しく追加：新しいチャットが始まったらUIを「一時停止」状態にリセットする
    if (typeof window.resetPauseButton === 'function') {
        window.resetPauseButton();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    // メモリから消されないようにグローバル配列に退避
    window.utterances.push(utterance);

    // ① まず先に「声」を確定させる（速度リセットバグ対策）
    const jaVoice = getJapaneseVoice();
    if (jaVoice) {
        utterance.voice = jaVoice;
        utterance.lang = jaVoice.lang;
    } else {
        utterance.lang = 'ja-JP';
    }

    // ② 声が確定した「後」に速度を設定する
    utterance.rate = 1.9;

    // エラーハンドリング
    utterance.onerror = (e) => console.log("読み上げエラー:", e);

    // 読み上げ完了時のクリーンアップ処理
    utterance.onend = () => {
        console.log("読み上げ完了");
        // 配列から削除してメモリを解放
        window.utterances = window.utterances.filter(u => u !== utterance);
    };

    // 読み上げ開始
    window.speechSynthesis.speak(utterance);
    console.log(`読み上げ開始（設定速度: ${utterance.rate}）:`, text.substring(0, 20) + "...");
}
// ----------------------------------------------------------------------------
// 4. UI監視処理：Geminiの回答完了を検知する
// タイマーではなく「停止ボタンの消失」をトリガーにすることで誤爆を完全に防ぐ。
// ----------------------------------------------------------------------------
const observer = new MutationObserver(() => {
    // 画面内から「生成を停止」ボタンを探す
    const stopButton = document.querySelector('button[aria-label*="停止"], button[aria-label*="Stop"], button[aria-label*="生成を停止"]');

    if (stopButton) {
        // ボタンが存在する ＝ 生成中
        if (!isGenerating) {
            console.log("[状態検知] 回答の生成が開始されました");
            isGenerating = true;
        }
    } else {
        // ボタンが消えた ＝ 生成完了
        if (isGenerating) {
            console.log("[状態検知] 生成完了。3秒後に読み上げを開始します...");
            isGenerating = false;

            // DOMの再構築（装飾やボタンの追加）が落ち着くまで3秒待つ
            setTimeout(() => {
                // モデルの回答エリアを厳密に指定するセレクタ群
                const selectors = [
                    'model-message .markdown',
                    'message-content .markdown',
                    'div[data-message-author-role="model"] .message-content',
                    '.model-response-text'
                ];
                const responseElements = document.querySelectorAll(selectors.join(', '));

                if (responseElements.length > 0) {
                    // 最新の回答要素をコピーして加工用にする
                    const latestElement = responseElements[responseElements.length - 1];
                    const clone = latestElement.cloneNode(true);

                    // 読み上げに不要なコードブロックや隠しUI要素を削除
                    clone.querySelectorAll('pre, .code-block, button, .visually-hidden, style').forEach(b => b.remove());

                    // 前後の空白をトリムしてテキストを抽出
                    const latestResponse = clone.innerText.trim();

                    // ▼ ここを新しいロジックに差し替えました！
                    if (latestResponse !== "" && window.lastReadText !== latestResponse) {
                        window.lastReadText = latestResponse;

                        // ui.js で管理しているフラグを確認
                        if (window.isAutoMode) {
                            speakText(latestResponse);
                        } else {
                            console.log("[デバッグ] AutoモードがOFFのため読み上げをスキップしました");
                        }
                    }
                    // ▲ 差し替え完了
                }
            }, 3000); // 3秒のバッファ
        }
    }
});

// ----------------------------------------------------------------------------
// 5. スクリプトの起動
// body全体の子要素と特定の属性変化を監視対象にする
// ----------------------------------------------------------------------------
const targetNode = document.querySelector('body');
if (targetNode) {
    observer.observe(targetNode, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['disabled', 'aria-label', 'class']
    });
    console.log("Gemini Auto-Reader: スタンバイ完了");
}