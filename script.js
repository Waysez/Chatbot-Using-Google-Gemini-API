// DOM Elements
const chatMessages = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');
const sendButton = document.getElementById('send-btn');
const menuButton = document.getElementById('menu-btn');
const settingsPanel = document.getElementById('settings-panel');
const apiKeyInput = document.getElementById('api-key');
const saveApiKeyButton = document.getElementById('save-api-key');
const deleteApiKeyButton = document.getElementById('delete-api-key');
const deleteConversationBtn = document.getElementById('delete-conversation-btn');
const modelDropdownBtn = document.querySelector('.model-dropdown-btn');
const modelDropdown = document.getElementById('model-dropdown');
const modelOptions = document.querySelectorAll('.model-option');
const themeButtons = document.querySelectorAll('.theme-btn');
const currentModelSpan = document.getElementById('current-model');

// Constants
const LOCAL_STORAGE_API_KEY = 'gemini_api_key';
const LOCAL_STORAGE_THEME = 'gemini_theme';
const LOCAL_STORAGE_MODEL = 'gemini_model';

// State variables
let apiKey = localStorage.getItem(LOCAL_STORAGE_API_KEY) || '';
let currentTheme = localStorage.getItem(LOCAL_STORAGE_THEME) || 'system';
let currentModel = localStorage.getItem(LOCAL_STORAGE_MODEL) || 'gemini-1.5-flash';
let isWaitingForResponse = false;
let hasActiveConversation = false; // Track if there's an active conversation
let conversationHistory = [];

// Load conversation history from sessionStorage if available
function loadConversationHistory() {
    const savedHistory = sessionStorage.getItem('conversationHistory');
    if (savedHistory) {
        try {
            conversationHistory = JSON.parse(savedHistory);
            // Restore messages in the UI
            conversationHistory.forEach(msg => {
                addMessageToChat(msg.content, msg.role === 'user' ? 'user' : 'bot');
            });
            if (conversationHistory.length > 0) {
                hasActiveConversation = true;
            }
        } catch (error) {
            console.error('Error loading conversation history:', error);
            // Reset if there's an error
            conversationHistory = [];
        }
    }
}

// Model mapping (model ID to display name and API model name)
const modelMap = {
    'gemini-1.5-flash': {
        displayName: 'Gemini 1.5 Flash',
        apiModel: 'gemini-1.5-flash'
    },
    'gemini-2.0-flash': {
        displayName: 'Gemini 2.0 Flash',
        apiModel: 'gemini-2.0-flash'
    },
    'gemini-2.5-flash': {
        displayName: 'Gemini 2.5 Flash',
        apiModel: 'gemini-2.5-flash'
    }
};

// Initialize the application
function init() {
    // Set up event listeners
    setupEventListeners();
    
    // Initialize theme
    applyTheme(currentTheme);
    updateThemeButtonSelection();
    
    // Initialize model selection
    updateModelSelection();
    
    // Initialize API key UI
    updateApiKeyUI();
    
    // Load conversation history from sessionStorage
    loadConversationHistory();
    // Update delete button state based on history
    updateDeleteButtonState();
    
    // Auto-resize textarea
    chatInput.addEventListener('input', autoResizeTextarea);
}

// Set up all event listeners
function setupEventListeners() {
    // Send message on button click or Enter key (without Shift)
    sendButton.addEventListener('click', sendMessage);
    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
    
    // Toggle settings panel
    menuButton.addEventListener('click', toggleSettingsPanel);
    
    // API key management
    saveApiKeyButton.addEventListener('click', saveApiKey);
    deleteApiKeyButton.addEventListener('click', deleteApiKey);
    
    // Model dropdown
    modelDropdownBtn.addEventListener('click', toggleModelDropdown);
    document.addEventListener('click', closeModelDropdownOnClickOutside);
    
    // Model selection
    modelOptions.forEach(option => {
        option.addEventListener('click', () => selectModel(option.dataset.model));
    });
    
    // Delete conversation button
    deleteConversationBtn.addEventListener('click', deleteConversation);

    // Theme selection
    themeButtons.forEach(button => {
        button.addEventListener('click', () => selectTheme(button.dataset.theme));
    });
}

// Toggle settings panel visibility
function toggleSettingsPanel() {
    settingsPanel.classList.toggle('show');
}

// Save API key to localStorage
function saveApiKey() {
    const newApiKey = apiKeyInput.value.trim();
    if (newApiKey) {
        apiKey = newApiKey;
        localStorage.setItem(LOCAL_STORAGE_API_KEY, apiKey);
        // Disable the input field after saving
        apiKeyInput.disabled = true;
        updateApiKeyUI();
        // Validate the API key with a test request
        testApiKey();
    } else {
        showError('Please enter a valid API key');
    }
}

// Test the API key with a simple request
async function testApiKey() {
    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
        const data = await response.json();
        
        if (response.ok) {
            showMessage('API key validated successfully', 'system');
        } else {
            throw new Error(data.error?.message || 'Invalid API key');
        }
    } catch (error) {
        showError(`API key validation failed: ${error.message}`);
        // Don't clear the key as it might be a temporary network issue
    }
}

// Delete API key from localStorage
function deleteApiKey() {
    apiKey = '';
    apiKeyInput.value = '';
    localStorage.removeItem(LOCAL_STORAGE_API_KEY);
    // Re-enable the input field when deleting the API key
    apiKeyInput.disabled = false;
    updateApiKeyUI();
}

// Update API key UI based on whether a key exists
function updateApiKeyUI() {
    if (apiKey) {
        apiKeyInput.value = '•'.repeat(24); // Mask the actual key
        apiKeyInput.disabled = true; // Ensure input is disabled when key exists
        deleteApiKeyButton.style.display = 'block';
        saveApiKeyButton.style.display = 'none';
    } else {
        apiKeyInput.value = '';
        apiKeyInput.disabled = false; // Enable input when no key exists
        deleteApiKeyButton.style.display = 'none';
        saveApiKeyButton.style.display = 'block';
    }
}

// Toggle model dropdown visibility
function toggleModelDropdown(e) {
    e.stopPropagation();
    modelDropdown.classList.toggle('show');
}

// Close model dropdown when clicking outside
function closeModelDropdownOnClickOutside(e) {
    if (!modelDropdownBtn.contains(e.target) && !modelDropdown.contains(e.target)) {
        modelDropdown.classList.remove('show');
    }
}

// Select a model
function selectModel(modelId) {
    if (modelMap[modelId] && modelId !== currentModel) {
        // Check if there's an active conversation
        if (hasActiveConversation) {
            // Show confirmation dialog
            if (confirm('Changing the model will reset the current conversation. Do you want to continue?')) {
                // User confirmed, reset conversation
                resetConversation();
                currentModel = modelId;
                localStorage.setItem(LOCAL_STORAGE_MODEL, modelId);
                updateModelSelection();
                showMessage('Model changed to ' + modelMap[modelId].displayName, 'system');
            }
        } else {
            // No active conversation, just switch the model
            currentModel = modelId;
            localStorage.setItem(LOCAL_STORAGE_MODEL, modelId);
            updateModelSelection();
        }
        modelDropdown.classList.remove('show');
    }
}

// Reset conversation
function resetConversation() {
    // Clear chat messages except welcome message
    while (chatMessages.firstChild) {
        chatMessages.removeChild(chatMessages.firstChild);
    }
    
    // Add welcome message back
    const welcomeDiv = document.createElement('div');
    welcomeDiv.classList.add('chat-welcome');
    welcomeDiv.innerHTML = `
        <h1>Created by</h1>
        <h2><a href="https://github.com/Waysez" target="_blank">Waysez</a></h2>
    `;
    chatMessages.appendChild(welcomeDiv);
    
    // Reset conversation state
    hasActiveConversation = false;
    // Disable delete conversation button
    deleteConversationBtn.disabled = true;
    
    // Clear conversation history from memory and sessionStorage
    conversationHistory = [];
    sessionStorage.removeItem('conversationHistory');
}

// Update model selection UI
function updateModelSelection() {
    // Update dropdown button text
    currentModelSpan.textContent = modelMap[currentModel]?.displayName || 'Gemini 1.5 Flash';
    
    // Update selected class in dropdown
    modelOptions.forEach(option => {
        if (option.dataset.model === currentModel) {
            option.classList.add('selected');
        } else {
            option.classList.remove('selected');
        }
    });
}

// Select a theme
function selectTheme(theme) {
    currentTheme = theme;
    localStorage.setItem(LOCAL_STORAGE_THEME, theme);
    applyTheme(theme);
    updateThemeButtonSelection();
}

// Apply the selected theme
function applyTheme(theme) {
    // Remove any existing theme attributes
    document.documentElement.removeAttribute('data-theme');
    
    if (theme === 'system') {
        // Check system preference
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
            document.documentElement.setAttribute('data-theme', 'light');
        }
        // Dark theme is default, so no need to set it explicitly
    } else {
        // Set theme directly
        document.documentElement.setAttribute('data-theme', theme);
    }
}

// Update theme button selection UI
function updateThemeButtonSelection() {
    themeButtons.forEach(button => {
        if (button.dataset.theme === currentTheme) {
            button.classList.add('selected');
        } else {
            button.classList.remove('selected');
        }
    });
}

// Auto-resize textarea based on content
function autoResizeTextarea() {
    chatInput.style.height = 'auto';
    chatInput.style.height = (chatInput.scrollHeight) + 'px';
}

// Send message to Gemini API
async function sendMessage() {
    const message = chatInput.value.trim();
    if (!message || isWaitingForResponse) return;
    
    console.log('Sending message:', message);
    
    // Check if API key exists
    if (!apiKey) {
        showError('Please enter your Google Gemini API key in the settings');
        toggleSettingsPanel();
        return;
    }
    
    // Add user message to chat
    addMessageToChat(message, 'user');
    
    // Add user message to conversation history
    conversationHistory.push({ role: 'user', content: message });
    
    // Mark that we have an active conversation
    hasActiveConversation = true;
    
    // Clear input and reset height
    chatInput.value = '';
    chatInput.style.height = 'auto';
    
    // Show typing indicator
    showTypingIndicator();
    
    // Set waiting flag
    isWaitingForResponse = true;
    
    try {
        console.log('Starting response generation');
        
        // Generate response (non-streaming)
        const response = await generateResponse(message);
        console.log('Full response received:', response);
        
        // Add bot response to conversation history only if we got a valid response
        if (response && response.trim()) {
            conversationHistory.push({ role: 'model', content: response });
            
            // Save conversation history to sessionStorage (limited context)
            saveConversationHistory();
            // Enable delete button since we now have conversation
            updateDeleteButtonState();
        } else {
            console.warn('Empty response received from API');
            showError('Received empty response from the API. Please try again.');
        }
    } catch (error) {
        console.error('Error in sendMessage:', error);
        // Remove typing indicator if it's still there
        removeTypingIndicator();
        // Show error message
        showError(error.message);
    } finally {
        // Reset waiting flag
        isWaitingForResponse = false;
        console.log('Message handling completed');
    }
}

// Delete conversation
function deleteConversation() {
    resetConversation();
    showMessage('Conversation deleted successfully', 'system');
}

// Update the state of delete conversation button
function updateDeleteButtonState() {
    deleteConversationBtn.disabled = conversationHistory.length === 0;
}

// Save conversation history to sessionStorage with limited context
function saveConversationHistory() {
    // Keep only the last 3 messages to limit context size and save quota
    const limitedHistory = conversationHistory.slice(-3);
    sessionStorage.setItem('conversationHistory', JSON.stringify(limitedHistory));
    console.log('Saved limited conversation history to sessionStorage:', limitedHistory);
}

// Generate response from Gemini API (non-streaming version)
async function generateResponse(prompt) {
    try {
        console.log('Generating response for prompt:', prompt);
        const apiModelName = modelMap[currentModel]?.apiModel || 'gemini-1.5-flash';
        console.log('Using model:', apiModelName);
        // Use non-streaming endpoint
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${apiModelName}:generateContent?key=${apiKey}`;
        
        // Create message content with context from previous messages (limited to last 2-3 messages)
        const messageContent = [];
        
        // Add context from previous messages (limited to last 2 messages)
        const contextMessages = conversationHistory.slice(-3, -1); // Skip the most recent user message
        for (const msg of contextMessages) {
            messageContent.push({
                role: msg.role === 'user' ? 'user' : 'model',
                parts: [{ text: msg.content }]
            });
        }
        
        // Add the current user message
        messageContent.push({
            role: 'user',
            parts: [{ text: prompt }]
        });
        
        console.log('Request payload:', JSON.stringify({
            contents: messageContent,
            generationConfig: {
                temperature: 0.7,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: 1024,
            }
        }));
        
        // Make the request
        const requestBody = {
            contents: messageContent,
            generationConfig: {
                temperature: 0.7,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: 1024,
            }
        };
        
        console.log('Sending request to:', url);
        console.log('Request body:', JSON.stringify(requestBody));
        
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });
        
        if (!response.ok) {
            console.error('API response not OK:', response.status, response.statusText);
            let errorMessage = 'Failed to generate response';
            try {
                const errorData = await response.json();
                console.error('Error data:', errorData);
                errorMessage = errorData.error?.message || errorMessage;
            } catch (e) {
                console.error('Failed to parse error response:', e);
            }
            throw new Error(errorMessage);
        }
        
        console.log('Response received successfully:', response.status);
        
        // Process the response
        const data = await response.json();
        console.log('Response data:', data);
        
        // Remove typing indicator
        removeTypingIndicator();
        
        let fullResponse = '';
        
        if (data.candidates && data.candidates.length > 0) {
            const candidate = data.candidates[0];
            
            // Check if content exists and has parts
            if (candidate.content && 
                candidate.content.parts && 
                candidate.content.parts.length > 0) {
                
                // Extract text from the part
                const part = candidate.content.parts[0];
                
                // Handle different response formats
                if (typeof part === 'string') {
                    fullResponse = part;
                } else if (part.text) {
                    fullResponse = part.text;
                } else {
                    console.warn('Unexpected part format:', part);
                    throw new Error('Received unexpected response format');
                }
                
                console.log('Extracted full response:', fullResponse);
                
                // Add the complete response to chat
                addMessageToChat(fullResponse, 'bot');
            } else {
                console.warn('Received candidate without valid content or parts:', candidate);
                throw new Error('Invalid response format');
            }
        } else {
            console.warn('No candidates in response data:', data);
            throw new Error('No response was generated');
        }
        
        // Return the full response
        console.log('Returning full response:', fullResponse);
        if (!fullResponse || fullResponse.trim() === '') {
            console.warn('Empty response generated');
            throw new Error('No response was generated. Please try again.');
        }
        return fullResponse;
    } catch (error) {
        // Remove typing indicator if it's still there
        removeTypingIndicator();
        
        if (error.message.includes('API key')) {
            throw new Error('Invalid API key. Please check your API key in settings.');
        } else if (error.name === 'TypeError' && error.message.includes('fetch')) {
            throw new Error('Network error. Please check your internet connection.');
        } else {
            throw new Error(`Error: ${error.message}`);
        }
    }
}

// Add message to chat
function addMessageToChat(text, sender) {
    console.log(`Adding message from ${sender}:`, text);
    
    // Make sure text is a string
    const textStr = String(text || '');
    
    if (!textStr.trim()) {
        console.warn('Empty message content for', sender);
    }
    
    const messageElement = document.createElement('div');
    messageElement.classList.add('message');
    
    if (sender === 'user') {
        messageElement.classList.add('user-message');
    } else if (sender === 'bot') {
        messageElement.classList.add('bot-message');
    } else {
        // System message or other types
        messageElement.classList.add('system-message');
    }
    
    // Parse Markdown to HTML and sanitize
    const rawHtml = marked.parse(textStr, { breaks: true });
    const safeHtml = DOMPurify.sanitize(rawHtml);
    
    messageElement.innerHTML = safeHtml;
    // Add copy buttons to any code blocks within the new message
    addCopyButtons(messageElement);
    chatMessages.appendChild(messageElement);
    console.log('Message element added to chat');
    
    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    // Utility: Add copy buttons to code blocks within a given container
function addCopyButtons(container) {
    const codeBlocks = container.querySelectorAll('pre > code');
    codeBlocks.forEach(code => {
        // Ensure the parent <pre> is positioned relatively for absolute button placement
        const pre = code.parentElement;
        pre.style.position = 'relative';

        // Avoid duplicating buttons if they already exist (e.g., during re-render)
        if (pre.querySelector('.copy-code-btn')) return;

        const btn = document.createElement('button');
        btn.className = 'copy-code-btn';
        btn.title = 'Copy to clipboard';
        btn.textContent = 'Copy';

        btn.addEventListener('click', () => {
            navigator.clipboard.writeText(code.innerText).then(() => {
                btn.textContent = 'Copied!';
                setTimeout(() => (btn.textContent = 'Copy'), 1500);
            }).catch(() => {
                btn.textContent = 'Error';
                setTimeout(() => (btn.textContent = 'Copy'), 1500);
            });
        });

        pre.appendChild(btn);
    });
}

// Remove welcome message if it exists
    const welcomeMessage = document.querySelector('.chat-welcome');
    if (welcomeMessage) {
        welcomeMessage.remove();
    }
}

// Show system message
function showMessage(message, type = 'system') {
    const messageElement = document.createElement('div');
    
    if (type === 'error') {
        messageElement.classList.add('error-message');
    } else {
        messageElement.classList.add('message', 'system-message');
    }
    
    messageElement.textContent = message;
    chatMessages.appendChild(messageElement);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    // Auto-remove all messages (system, error, confirmation) after 5 seconds
    setTimeout(() => {
        messageElement.classList.add('fade-out');
        setTimeout(() => {
            if (messageElement.parentNode) {
                messageElement.remove();
            }
        }, 300); // Remove after fade animation completes
    }, 5000);
}

// Show error message
function showError(message) {
    showMessage(message, 'error');
}

// Show typing indicator
function showTypingIndicator() {
    const typingIndicator = document.createElement('div');
    typingIndicator.classList.add('typing-indicator');
    typingIndicator.innerHTML = `
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
    `;
    typingIndicator.id = 'typing-indicator';
    chatMessages.appendChild(typingIndicator);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Remove typing indicator
function removeTypingIndicator() {
    const typingIndicator = document.getElementById('typing-indicator');
    if (typingIndicator) {
        typingIndicator.remove();
    }
}

// Listen for system theme changes
if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (currentTheme === 'system') {
            applyTheme('system');
        }
    });
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', init);