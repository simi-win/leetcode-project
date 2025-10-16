// Utility to parse LeetCode problem info from current URL and DOM
function getProblemInfoFromLocation() {
  const url = new URL(window.location.href);

  // Normalize hostname for leetcode.com / leetcode.cn and subdomains
  const hostname = url.hostname;

  // Supported URL patterns to extract slug
  // Examples:
  // - https://leetcode.com/problems/two-sum/
  // - https://leetcode.com/problems/two-sum/description/
  // - https://leetcode.com/problems/two-sum/solutions/...
  // - https://leetcode.cn/problems/two-sum/
  // - https://leetcode.com/studyplan/.../problems/two-sum/ (fallback by DOM)
  let slug = null;

  const path = url.pathname.replace(/\/+$/, ""); // trim trailing slash
  const parts = path.split("/").filter(Boolean);

  // Primary pattern: /problems/<slug>(/*)?
  const problemsIdx = parts.indexOf("problems");
  if (problemsIdx !== -1 && parts.length > problemsIdx + 1) {
    slug = parts[problemsIdx + 1];
  }

  // Fallback: GitHub-like discuss URL sometimes embeds slug differently; try DOM
  if (!slug) {
    const anchor = document.querySelector('a[href^="/problems/"]');
    if (anchor) {
      const m = anchor.getAttribute("href").match(/^\/problems\/([^\/]+)/);
      if (m) slug = m[1];
    }
  }

  // Try to get questionId from JSON embedded in the page if available (LeetCode often exposes this via Apollo/Next data or script tags)
  let questionId = null;
  try {
    // Approach 1: Look for a script tag containing __NEXT_DATA__ with questionId
    const nextDataEl = document.getElementById("__NEXT_DATA__");
    if (nextDataEl?.textContent) {
      const nextData = JSON.parse(nextDataEl.textContent);
      // Known paths may vary; attempt common locations
      const possibleObjects = [
        nextData?.props?.pageProps?.dehydratedState,
        nextData?.props?.pageProps,
        nextData?.query,
      ].filter(Boolean);

      for (const obj of possibleObjects) {
        const jsonStr = JSON.stringify(obj);
        const idMatch = jsonStr.match(/"questionId"\s*:\s*"?(\d+)"?/);
        if (idMatch) {
          questionId = idMatch[1];
          break;
        }
      }
    }
  } catch (_) {
    // best-effort
  }

  return { slug, questionId, hostname, url: url.toString() };
}

function shallowEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}

let lastDetected = null;

function detectAndNotify() {
  const info = getProblemInfoFromLocation();
  if (!info.slug) return; // not on a problem page
  if (shallowEqual(lastDetected, info)) return;
  lastDetected = info;

  // For now, just log to the console; later we can message background/popup
  console.log("LeetCode problem detected", info);

  // Example: send to extension runtime if needed
  if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
    chrome.runtime.sendMessage({ type: "leetcodeProblemDetected", payload: info });
  }
}

// Initial detection after DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", detectAndNotify, { once: true });
} else {
  detectAndNotify();
}

// Handle SPA navigations: intercept pushState/replaceState and popstate
(function patchHistoryMethods() {
  const origPushState = history.pushState;
  const origReplaceState = history.replaceState;
  history.pushState = function patchedPushState(state, title, url) {
    const result = origPushState.apply(this, arguments);
    queueMicrotask(detectAndNotify);
    return result;
  };
  history.replaceState = function patchedReplaceState(state, title, url) {
    const result = origReplaceState.apply(this, arguments);
    queueMicrotask(detectAndNotify);
    return result;
  };
  window.addEventListener("popstate", () => {
    queueMicrotask(detectAndNotify);
  });
})();

// Also observe URL changes via MutationObserver as a backup when the app rerenders without history changes
const mo = new MutationObserver(() => detectAndNotify());
mo.observe(document.documentElement, { childList: true, subtree: true });

// ===== CHAT WIDGET AND CODE SELECTION FUNCTIONALITY =====

class CodeSelectionHandler {
    constructor() {
        this.floatingButton = null;
        this.selectedText = '';
        this.isButtonVisible = false;
        this.chatWidget = null;
        
        this.init();
    }
    
    init() {
        this.createFloatingButton();
        this.setupEventListeners();
        this.injectChatWidget();
    }
    
    createFloatingButton() {
        // Create the floating "C" button
        this.floatingButton = document.createElement('div');
        this.floatingButton.id = 'code-selection-button';
        this.floatingButton.innerHTML = `
            <div style="
                position: absolute;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                width: 32px;
                height: 32px;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                font-weight: bold;
                font-size: 14px;
                cursor: pointer;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                z-index: 10001;
                transition: all 0.2s ease;
                border: 2px solid white;
                user-select: none;
            " onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'">
                C
            </div>
        `;
        
        this.floatingButton.style.display = 'none';
        document.body.appendChild(this.floatingButton);
        
        // Add click handler
        this.floatingButton.addEventListener('click', (e) => {
            e.stopPropagation();
            this.handleCodeSelection();
        });
    }
    
    setupEventListeners() {
        // Listen for text selection
        document.addEventListener('mouseup', (e) => {
            setTimeout(() => this.handleTextSelection(), 10);
        });
        
        // Hide button when clicking elsewhere
        document.addEventListener('click', (e) => {
            if (!this.floatingButton.contains(e.target)) {
                this.hideButton();
            }
        });
        
        // Hide button on scroll
        document.addEventListener('scroll', () => {
            this.hideButton();
        }, true);
        
        // Handle escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.hideButton();
            }
        });
    }
    
    handleTextSelection() {
        const selection = window.getSelection();
        const selectedText = selection.toString().trim();
        
        if (selectedText.length > 10) { // Only show for meaningful selections
            this.selectedText = selectedText;
            this.showButton(selection);
        } else {
            this.hideButton();
        }
    }
    
    showButton(selection) {
        if (!selection.rangeCount) return;
        
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        
        // Position the button near the selection
        const scrollX = window.pageXOffset || document.documentElement.scrollLeft;
        const scrollY = window.pageYOffset || document.documentElement.scrollTop;
        
        this.floatingButton.style.left = (rect.right + scrollX + 10) + 'px';
        this.floatingButton.style.top = (rect.top + scrollY - 5) + 'px';
        this.floatingButton.style.display = 'block';
        
        this.isButtonVisible = true;
    }
    
    hideButton() {
        this.floatingButton.style.display = 'none';
        this.isButtonVisible = false;
    }
    
    handleCodeSelection() {
        if (!this.selectedText) return;
        
        // Hide the button
        this.hideButton();
        
        // Clear the selection
        window.getSelection().removeAllRanges();
        
        // Send the selected code to the chat widget
        this.sendCodeToChat(this.selectedText);
    }
    
    sendCodeToChat(code) {
        // Send message to the chat widget
        window.postMessage({
            type: 'SEND_CODE_TO_CHAT',
            code: code
        }, '*');
        
        // Also send to extension if needed
        if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
            chrome.runtime.sendMessage({
                type: 'codeSelected',
                code: code,
                url: window.location.href
            });
        }
    }
    
    injectChatWidget() {
        // Create iframe for the chat widget
        const iframe = document.createElement('iframe');
        iframe.id = 'chat-widget-iframe';
        iframe.src = chrome.runtime.getURL('chat-widget.html');
        iframe.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            border: none;
            pointer-events: none;
            z-index: 10000;
        `;
        
        document.body.appendChild(iframe);
        this.chatWidget = iframe;
        
        // Allow pointer events on the iframe content
        iframe.onload = () => {
            iframe.style.pointerEvents = 'auto';
        };
    }
    
    showChatWidget() {
        if (this.chatWidget) {
            window.postMessage({
                type: 'SHOW_CHAT_WIDGET'
            }, '*');
        }
    }
}

// Initialize the code selection handler
const codeSelectionHandler = new CodeSelectionHandler();

// Add a keyboard shortcut to show the chat widget (Ctrl/Cmd + Shift + C)
document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'C') {
        e.preventDefault();
        codeSelectionHandler.showChatWidget();
    }
});

// Add a floating toggle button for the chat widget
const toggleButton = document.createElement('div');
toggleButton.innerHTML = `
    <div style="
        position: fixed;
        bottom: 20px;
        left: 20px;
        width: 50px;
        height: 50px;
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        z-index: 10002;
        transition: all 0.2s ease;
        border: 2px solid white;
        user-select: none;
        font-size: 18px;
    " onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'">
        💬
    </div>
`;

toggleButton.addEventListener('click', () => {
    codeSelectionHandler.showChatWidget();
});

document.body.appendChild(toggleButton);


