class ChatWidget {
    constructor() {
        this.widget = document.getElementById('chatWidget');
        this.messagesContainer = document.getElementById('chatMessages');
        this.chatInput = document.getElementById('chatInput');
        this.sendButton = document.getElementById('sendButton');
        this.minimizeBtn = document.getElementById('minimizeBtn');
        this.closeBtn = document.getElementById('closeBtn');
        this.codePreview = document.getElementById('codePreview');
        this.codePreviewContent = document.getElementById('codePreviewContent');
        this.chatHeader = document.getElementById('chatHeader');
        
        this.isMinimized = false;
        this.isDragging = false;
        this.dragOffset = { x: 0, y: 0 };
        this.messages = this.loadMessages();
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.renderMessages();
        this.setupDragAndDrop();
    }
    
    setupEventListeners() {
        // Send message
        this.sendButton.addEventListener('click', () => this.sendMessage());
        this.chatInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });
        
        // Widget controls
        this.minimizeBtn.addEventListener('click', () => this.toggleMinimize());
        this.closeBtn.addEventListener('click', () => this.hide());
        
        // Listen for messages from content script
        window.addEventListener('message', (e) => {
            if (e.data.type === 'SHOW_CHAT_WIDGET') {
                this.show();
            } else if (e.data.type === 'SEND_CODE_TO_CHAT') {
                this.handleCodeSelection(e.data.code);
            }
        });
    }
    
    setupDragAndDrop() {
        this.chatHeader.addEventListener('mousedown', (e) => {
            if (e.target.closest('button')) return; // Don't drag if clicking buttons
            
            this.isDragging = true;
            const rect = this.widget.getBoundingClientRect();
            this.dragOffset.x = e.clientX - rect.left;
            this.dragOffset.y = e.clientY - rect.top;
            
            document.addEventListener('mousemove', this.handleDrag);
            document.addEventListener('mouseup', this.handleDragEnd);
        });
    }
    
    handleDrag = (e) => {
        if (!this.isDragging) return;
        
        const x = e.clientX - this.dragOffset.x;
        const y = e.clientY - this.dragOffset.y;
        
        // Keep widget within viewport bounds
        const maxX = window.innerWidth - this.widget.offsetWidth;
        const maxY = window.innerHeight - this.widget.offsetHeight;
        
        this.widget.style.left = Math.max(0, Math.min(x, maxX)) + 'px';
        this.widget.style.top = Math.max(0, Math.min(y, maxY)) + 'px';
        this.widget.style.right = 'auto';
        this.widget.style.bottom = 'auto';
    }
    
    handleDragEnd = () => {
        this.isDragging = false;
        document.removeEventListener('mousemove', this.handleDrag);
        document.removeEventListener('mouseup', this.handleDragEnd);
    }
    
    show() {
        this.widget.classList.remove('hidden');
        this.chatInput.focus();
    }
    
    hide() {
        this.widget.classList.add('hidden');
    }
    
    toggleMinimize() {
        this.isMinimized = !this.isMinimized;
        this.widget.classList.toggle('minimized', this.isMinimized);
        
        if (this.isMinimized) {
            this.minimizeBtn.innerHTML = `
                <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                    <rect x="2" y="4" width="8" height="4"/>
                </svg>
            `;
        } else {
            this.minimizeBtn.innerHTML = `
                <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                    <rect x="2" y="5" width="8" height="2"/>
                </svg>
            `;
        }
    }
    
    handleCodeSelection(code) {
        this.show();
        this.codePreviewContent.textContent = code;
        this.codePreview.classList.remove('hidden');
        
        // Auto-send the code with a helpful prompt
        const message = `Help me debug this code:\n\n${code}`;
        this.addMessage('user', message);
        this.sendToAPI(message);
    }
    
    async sendMessage() {
        const message = this.chatInput.value.trim();
        if (!message) return;
        
        // Add user message
        this.addMessage('user', message);
        this.chatInput.value = '';
        this.sendButton.disabled = true;
        
        // Send to API
        await this.sendToAPI(message);
        
        this.sendButton.disabled = false;
    }
    
    async sendToAPI(message) {
        try {
            // Show typing indicator
            this.showTypingIndicator();
            
            // Send to your backend API
            const response = await fetch('http://localhost:5000/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ message })
            });
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            this.hideTypingIndicator();
            this.addMessage('assistant', data.response || data.message || 'No response received');
            
        } catch (error) {
            console.error('Error sending message:', error);
            this.hideTypingIndicator();
            this.addMessage('assistant', 'Sorry, I encountered an error. Please make sure the AI backend is running on http://localhost:5000');
        }
    }
    
    addMessage(role, content) {
        const message = {
            id: Date.now(),
            role,
            content,
            timestamp: new Date().toISOString()
        };
        
        this.messages.push(message);
        this.renderMessages();
        this.saveMessages();
        this.scrollToBottom();
    }
    
    renderMessages() {
        // Clear welcome message if we have actual messages
        if (this.messages.length > 0) {
            this.messagesContainer.innerHTML = '';
        }
        
        this.messages.forEach(message => {
            const messageEl = document.createElement('div');
            messageEl.className = `message ${message.role}`;
            
            const contentEl = document.createElement('div');
            contentEl.className = 'message-content';
            contentEl.textContent = message.content;
            
            const timeEl = document.createElement('div');
            timeEl.className = 'message-time';
            timeEl.textContent = this.formatTime(message.timestamp);
            
            messageEl.appendChild(contentEl);
            messageEl.appendChild(timeEl);
            this.messagesContainer.appendChild(messageEl);
        });
    }
    
    showTypingIndicator() {
        const typingEl = document.createElement('div');
        typingEl.className = 'message assistant';
        typingEl.id = 'typing-indicator';
        
        typingEl.innerHTML = `
            <div class="typing-indicator">
                <span>AI is typing</span>
                <div class="typing-dots">
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                </div>
            </div>
        `;
        
        this.messagesContainer.appendChild(typingEl);
        this.scrollToBottom();
    }
    
    hideTypingIndicator() {
        const typingEl = document.getElementById('typing-indicator');
        if (typingEl) {
            typingEl.remove();
        }
    }
    
    scrollToBottom() {
        this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }
    
    formatTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;
        
        if (diff < 60000) { // Less than 1 minute
            return 'Just now';
        } else if (diff < 3600000) { // Less than 1 hour
            return `${Math.floor(diff / 60000)}m ago`;
        } else if (diff < 86400000) { // Less than 1 day
            return `${Math.floor(diff / 3600000)}h ago`;
        } else {
            return date.toLocaleDateString();
        }
    }
    
    loadMessages() {
        try {
            const saved = localStorage.getItem('chat-widget-messages');
            return saved ? JSON.parse(saved) : [];
        } catch (error) {
            console.error('Error loading messages:', error);
            return [];
        }
    }
    
    saveMessages() {
        try {
            localStorage.setItem('chat-widget-messages', JSON.stringify(this.messages));
        } catch (error) {
            console.error('Error saving messages:', error);
        }
    }
    
    clearHistory() {
        this.messages = [];
        this.renderMessages();
        this.saveMessages();
    }
}

// Initialize the chat widget when the page loads
document.addEventListener('DOMContentLoaded', () => {
    window.chatWidget = new ChatWidget();
});
