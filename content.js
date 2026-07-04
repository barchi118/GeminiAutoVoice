let typingTimer;
const doneTypingInterval = 1000; // ココアさんの環境のベスト値
let currentUrl = location.href;
let isBlocking = true;
window.currentUtterance = null;

setTimeout(() => {
    isBlocking = false;
    console.log("Gemini Auto-Reader: スタンバイ完了");
}, 3000);

setInterval(() => {
    if (currentUrl !== location.href) {
        console.log("チャットの移動を検知。一時ブロックします。");
        currentUrl = location.href;
        isBlocking = true;
        clearTimeout(typingTimer);

        setTimeout(() => {
            const elements = document.querySelectorAll('.message-content, [data-test-id="message-content"], message-text, .markdown');
            if (elements.length > 0) {
                window.lastReadText = elements[elements.length - 1].innerText;
            }
            isBlocking = false;
            console.log("Gemini Auto-Reader: 読み上げスタンバイ再開");
        }, 2500);
    }
}, 500);

function speakText(text) {
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    window.currentUtterance = utterance;

    utterance.rate = 2.0;
    utterance.lang = 'ja-JP';

    const voices = window.speechSynthesis.getVoices();
    const googleVoice = voices.find(voice => voice.name === 'Google 日本語' || voice.name === 'Google Japanese');
    const fallbackJaVoice = voices.find(voice => voice.lang === 'ja-JP');

    if (googleVoice) {
        utterance.voice = googleVoice;
    } else if (fallbackJaVoice) {
        utterance.voice = fallbackJaVoice;
    }

    utterance.onerror = function (e) {
        console.log("読み上げエラー発生:", e);
    };

    window.speechSynthesis.speak(utterance);
    console.log("読み上げを開始しました: 2.0倍速 \n内容:", text.substring(0, 20) + "...");
}

const observer = new MutationObserver((mutations) => {
    if (isBlocking) return;

    clearTimeout(typingTimer);

    typingTimer = setTimeout(() => {
        // ▼ 復活ポイント：Geminiの多様なクラス名に完全対応
        const selectors = [
            '.message-content',
            '[data-test-id="message-content"]',
            '.markdown',
            '.model-response-text',
            'user-facing-text',
            'message-text'
        ];

        const responseElements = document.querySelectorAll(selectors.join(', '));

        // ▼ デバッグ強化：タイマーが動いたか、要素を何個見つけたかを出力
        console.log(`[デバッグ] 検知処理発火：回答エリア候補を ${responseElements.length} 個発見`);

        if (responseElements.length > 0) {
            const latestElement = responseElements[responseElements.length - 1];
            const clone = latestElement.cloneNode(true);

            // コードブロックや不要なUI（スタイルタグなど）も削除
            const removeTargets = clone.querySelectorAll('pre, .code-block, button, .visually-hidden, style');
            removeTargets.forEach(block => block.remove());

            const latestResponse = clone.innerText;

            if (latestResponse && latestResponse.trim() !== "") {
                if (window.lastReadText !== latestResponse) {
                    speakText(latestResponse);
                    window.lastReadText = latestResponse;
                } else {
                    console.log("[デバッグ] 前回と同じ文章のためスキップしました");
                }
            } else {
                console.log("[デバッグ] 抽出したテキストが空でした");
            }
        } else {
            console.log("[デバッグ] 回答エリアが見つかりません");
        }
    }, doneTypingInterval);
});

const targetNode = document.querySelector('body');
if (targetNode) {
    observer.observe(targetNode, { childList: true, subtree: true, characterData: true });
}