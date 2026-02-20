document.addEventListener('DOMContentLoaded', () => {
    // 初始化主题
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeButton(savedTheme);
    
    // 元素引用
    const apiKeyInput = document.getElementById('apiKeyInput');
    const saveApiKeyBtn = document.getElementById('saveApiKeyBtn');
    const modelSelect = document.getElementById('modelSelect');
    const chatHistory = document.getElementById('chatHistory');
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    const historyList = document.getElementById('historyList');
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');
    const themeToggle = document.getElementById('themeToggle');
    
    // 状态
    let apiKey = localStorage.getItem('deepseek_api_key') || '';
    let currentModel = localStorage.getItem('deepseek_model') || 'deepseek-chat';
    let conversations = JSON.parse(localStorage.getItem('deepseek_conversations') || '[]');
    let currentConversationId = null;
    
    // 初始化
    if (apiKey) {
        apiKeyInput.value = '••••••••••••••••';
    }
    modelSelect.value = currentModel;
    renderHistoryList();
    
    // 事件绑定
    saveApiKeyBtn.addEventListener('click', saveApiKey);
    sendBtn.addEventListener('click', sendMessage);
    messageInput.addEventListener('keydown', handleKeyDown);
    messageInput.addEventListener('input', adjustTextareaHeight);
    modelSelect.addEventListener('change', changeModel);
    clearHistoryBtn.addEventListener('click', clearHistory);
    themeToggle.addEventListener('click', toggleTheme);
    
    // 功能函数
    function saveApiKey() {
        const key = apiKeyInput.value.trim();
        if (key.startsWith('sk-') && key.length > 20) {
            apiKey = key;
            localStorage.setItem('deepseek_api_key', key);
            apiKeyInput.value = '••••••••••••••••';
            showNotification('✅ API密钥已保存！', 'success');
        } else {
            showNotification('❌ 请输入有效的DeepSeek API密钥（以sk-开头）', 'error');
            apiKeyInput.value = '';
        }
    }
    
    function changeModel() {
        currentModel = modelSelect.value;
        localStorage.setItem('deepseek_model', currentModel);
        showNotification(`🔄 已切换到: ${currentModel}`, 'info');
    }
    
    function toggleTheme() {
        const newTheme = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateThemeButton(newTheme);
    }
    
    function updateThemeButton(theme) {
        themeToggle.innerHTML = theme === 'dark' 
            ? '☀️ 浅色模式' 
            : '🌙 深色模式';
    }
    
    function handleKeyDown(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    }
    
    function adjustTextareaHeight() {
        messageInput.style.height = 'auto';
        messageInput.style.height = Math.min(messageInput.scrollHeight, 200) + 'px';
    }
    
    async function sendMessage() {
        const message = messageInput.value.trim();
        if (!message) return;
        
        if (!apiKey) {
            showNotification('⚠️ 请先保存DeepSeek API密钥！', 'error');
            return;
        }
        
        // 添加用户消息
        addMessage(message, 'user');
        messageInput.value = '';
        adjustTextareaHeight();
        
        // 显示加载状态
        const loadingEl = document.createElement('div');
        loadingEl.className = 'message assistant';
        loadingEl.innerHTML = '<div class="loading"></div>';
        chatHistory.appendChild(loadingEl);
        scrollToBottom();
        
        try {
            const response = await callDeepSeekAPI(message);
            // 移除加载状态
            chatHistory.removeChild(loadingEl);
            // 添加AI回复
            addMessage(response, 'assistant');
            // 保存对话
            saveConversation(message, response);
        } catch (error) {
            chatHistory.removeChild(loadingEl);
            showError(`❌ 错误: ${error.message || 'API调用失败'}`);
            console.error('API Error:', error);
        }
    }
    
    async function callDeepSeekAPI(message) {
        const response = await fetch('https://api.deepseek.com/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: currentModel,
                messages: [{ role: 'user', content: message }],
                stream: false
            })
        });
        
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error?.message || `HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        return data.choices[0].message.content || '（无回复内容）';
    }
    
    function addMessage(content, role) {
        const msgEl = document.createElement('div');
        msgEl.className = `message ${role}`;
        msgEl.textContent = content;
        chatHistory.appendChild(msgEl);
        scrollToBottom();
    }
    
    function showError(message) {
        const errorEl = document.createElement('div');
        errorEl.className = 'error-banner';
        errorEl.textContent = message;
        chatHistory.appendChild(errorEl);
        scrollToBottom();
    }
    
    function scrollToBottom() {
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }
    
    function saveConversation(userMsg, aiMsg) {
        const now = Date.now();
        const title = userMsg.substring(0, 40) + (userMsg.length > 40 ? '...' : '');
        
        if (!currentConversationId || !conversations.some(c => c.id === currentConversationId)) {
            // 新对话
            const newConv = {
                id: now.toString(),
                title: title,
                messages: [
                    { role: 'user', content: userMsg, time: now },
                    { role: 'assistant', content: aiMsg, time: now }
                ],
                lastUpdate: now
            };
            conversations.unshift(newConv);
            currentConversationId = newConv.id;
        } else {
            // 更新现有对话
            const conv = conversations.find(c => c.id === currentConversationId);
            if (conv) {
                conv.messages.push(
                    { role: 'user', content: userMsg, time: now },
                    { role: 'assistant', content: aiMsg, time: now }
                );
                conv.lastUpdate = now;
                conv.title = conversations[0].messages[0].content.substring(0, 40) + '...';
                
                // 移至顶部
                conversations = conversations.filter(c => c.id !== currentConversationId);
                conversations.unshift(conv);
            }
        }
        
        localStorage.setItem('deepseek_conversations', JSON.stringify(conversations));
        renderHistoryList();
    }
    
    function renderHistoryList() {
        historyList.innerHTML = '';
        
        if (conversations.length === 0) {
            historyList.innerHTML = '<div class="history-item" style="text-align:center;color:#aaa;padding:20px">📭 暂无对话历史</div>';
            return;
        }
        
        conversations.forEach(conv => {
            const item = document.createElement('div');
            item.className = `history-item ${conv.id === currentConversationId ? 'active' : ''}`;
            item.innerHTML = `
                <span class="title">${conv.title}</span>
                <span class="preview">${new Date(conv.lastUpdate).toLocaleString('zh-CN')}</span>
            `;
            item.addEventListener('click', () => loadConversation(conv.id));
            historyList.appendChild(item);
        });
    }
    
    function loadConversation(id) {
        const conv = conversations.find(c => c.id === id);
        if (!conv) return;
        
        currentConversationId = id;
        chatHistory.innerHTML = '';
        
        conv.messages.forEach(msg => {
            addMessage(msg.content, msg.role);
        });
        
        renderHistoryList();
        scrollToBottom();
    }
    
    function clearHistory() {
        if (confirm('⚠️ 确定清空所有对话历史？此操作不可恢复！')) {
            conversations = [];
            currentConversationId = null;
            localStorage.removeItem('deepseek_conversations');
            chatHistory.innerHTML = '<div style="text-align:center;padding:30px;color:#888">💬 开始新对话吧！</div>';
            renderHistoryList();
            showNotification('✅ 对话历史已清空', 'success');
        }
    }
    
    function showNotification(message, type) {
        // 移除现有通知
        const existing = document.getElementById('notification');
        if (existing) existing.remove();
        
        const notif = document.createElement('div');
        notif.id = 'notification';
        notif.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 14px 24px;
            border-radius: 12px;
            color: white;
            font-weight: 600;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 10000;
            animation: slideIn 0.3s, fadeOut 0.5s 2.5s forwards;
            max-width: 350px;
            text-align: center;
        `;
        
        switch(type) {
            case 'success': 
                notif.style.background = '#4caf50'; 
                break;
            case 'error': 
                notif.style.background = '#f44336'; 
                break;
            case 'info': 
                notif.style.background = '#2196f3'; 
                break;
        }
        
        notif.textContent = message;
        document.body.appendChild(notif);
        
        // 动画关键帧
        const style = document.createElement('style');
        style.innerHTML = `
            @keyframes slideIn { from { transform: translateX(150%); opacity:0; } to { transform: translateX(0); opacity:1; } }
            @keyframes fadeOut { to { opacity:0; transform: translateX(100%); } }
        `;
        document.head.appendChild(style);
        
        setTimeout(() => {
            notif.remove();
            style.remove();
        }, 3000);
    }
});