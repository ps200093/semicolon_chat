const chatMessages = document.getElementById('chat-messages');
const userInput = document.getElementById('user-input');
const settingsButton = document.getElementById('settingsButton');
const promptModal = document.getElementById('promptModal');
const systemPrompt = document.getElementById('systemPrompt');
const savePromptButton = document.getElementById('savePrompt');
const closeModalButton = document.getElementById('closeModal');
const newChatButton = document.getElementById('newChatButton');
const newChatModal = document.getElementById('newChatModal');
const newChatName = document.getElementById('newChatName');
const createNewChatButton = document.getElementById('createNewChat');
const closeNewChatModal = document.getElementById('closeNewChatModal');

// 현재 활성화된 채팅방 ID
let currentRoomId = null;

// 마크다운 설정
marked.setOptions({
    breaks: true,  // 줄바꿈 활성화
    gfm: true      // GitHub Flavored Markdown 활성화
});

// 채팅방 생성 모달 관련 이벤트 리스너
newChatButton.addEventListener('click', () => {
    newChatModal.classList.add('show');
    newChatName.focus();
});

closeNewChatModal.addEventListener('click', () => {
    newChatModal.classList.remove('show');
    newChatName.value = '';
});

newChatModal.addEventListener('click', (e) => {
    if (e.target === newChatModal) {
        newChatModal.classList.remove('show');
        newChatName.value = '';
    }
});

// 새 채팅방 생성
createNewChatButton.addEventListener('click', async () => {
    const name = newChatName.value.trim() || null;
    
    try {
        const response = await fetch('/create_room', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name: name })
        });

        const data = await response.json();
        
        if (data.success && data.redirect_url) {
            window.location.href = data.redirect_url;
        }
    } catch (error) {
        console.error('Error creating new chat room:', error);
    }
});

// 채팅방 삭제
document.querySelectorAll('.delete-room-button').forEach(button => {
    button.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        if (!confirm('이 채팅방을 삭제하시겠습니까?')) return;
        
        const roomId = button.dataset.roomId;
        
        try {
            const response = await fetch(`/delete_room/${roomId}`, {
                method: 'POST'
            });

            const data = await response.json();
            
            if (data.success && data.redirect_url) {
                window.location.href = data.redirect_url;
            }
        } catch (error) {
            console.error('Error deleting chat room:', error);
        }
    });
});

// 모달 관련 이벤트 리스너
settingsButton.addEventListener('click', () => {
    promptModal.classList.add('show');
});

closeModalButton.addEventListener('click', () => {
    promptModal.classList.remove('show');
});

// 모달 외부 클릭 시 닫기
promptModal.addEventListener('click', (e) => {
    if (e.target === promptModal) {
        promptModal.classList.remove('show');
    }
});

// 프롬프트 저장
savePromptButton.addEventListener('click', async () => {
    const newPrompt = systemPrompt.value.trim();
    
    try {
        const response = await fetch(`/update_room_prompt/${currentRoomId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ prompt: newPrompt })
        });

        const data = await response.json();
        
        if (data.success) {
            // 성공 메시지 표시
            addMessage('시스템 프롬프트가 업데이트되었습니다. 이전 대화 내용이 초기화됩니다.');
            // 채팅 기록 초기화
            chatMessages.innerHTML = '';
            addMessage('안녕하세요! 무엇을 도와드릴까요?', false);
            // 모달 닫기
            promptModal.classList.remove('show');
        } else {
            addMessage('프롬프트 업데이트 중 오류가 발생했습니다: ' + data.error);
        }
    } catch (error) {
        console.error('Error updating prompt:', error);
        addMessage('프롬프트 업데이트 중 오류가 발생했습니다.');
    }
});

// 로딩 메시지 추가
function addLoadingMessage() {
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'message loading bot';
    loadingDiv.innerHTML = '생각 중입니다<div class="loading-dots"><span></span><span></span><span></span></div>';
    chatMessages.appendChild(loadingDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return loadingDiv;
}

// 로딩 메시지 제거
function removeLoadingMessage(loadingDiv) {
    if (loadingDiv && loadingDiv.parentNode) {
        loadingDiv.parentNode.removeChild(loadingDiv);
    }
}

// 채팅방 로드
async function loadChatRoom(roomId) {
    try {
        const response = await fetch(`/get_room_history/${roomId}`);
        const data = await response.json();
        
        if (data.success) {
            // 시스템 프롬프트 설정
            systemPrompt.value = data.system_prompt;
            currentRoomId = roomId;
            
            // 기존 메시지 지우기
            chatMessages.innerHTML = '';
            
            // 대화 기록 표시
            if (data.history.length > 0) {
                data.history.forEach(msg => {
                    addMessage(msg.content, msg.role === 'user');
                });
            } else {
                addMessage('안녕하세요! 무엇을 도와드릴까요?', false);
            }
        }
    } catch (error) {
        console.error('Error loading chat history:', error);
        addMessage('대화 기록을 불러오는 중 오류가 발생했습니다.');
    }
}

function addMessage(message, isUser = false) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isUser ? 'user' : 'bot'}`;
    
    // 모든 메시지에 마크다운 적용
    const htmlContent = marked.parse(message);
    // XSS 방지를 위한 HTML 정제
    const cleanHtml = DOMPurify.sanitize(htmlContent);
    messageDiv.innerHTML = cleanHtml;
    
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function sendMessage() {
    if (!currentRoomId) return;
    
    const message = userInput.value.trim();
    if (!message) return;

    // 사용자 메시지 표시
    addMessage(message, true);
    userInput.value = '';
    userInput.style.height = 'auto'; // textarea 높이 초기화

    // 로딩 메시지 추가
    const loadingDiv = addLoadingMessage();

    try {
        const response = await fetch(`/chat/${currentRoomId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ message: message })
        });

        const data = await response.json();
        
        // 로딩 메시지 제거
        removeLoadingMessage(loadingDiv);
        
        if (data.error) {
            addMessage('죄송합니다. 오류가 발생했습니다: ' + data.error);
        } else {
            addMessage(data.response);
        }
    } catch (error) {
        // 로딩 메시지 제거
        removeLoadingMessage(loadingDiv);
        addMessage('서버와의 통신 중 오류가 발생했습니다.');
        console.error('Error:', error);
    }
}

// 키보드 이벤트 처리
userInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault(); // 기본 동작 방지
        sendMessage();
    }
    // Shift+Enter는 기본 동작(줄바꿈) 허용
});

// textarea 높이 자동 조정
userInput.addEventListener('input', () => {
    userInput.style.height = 'auto';
    userInput.style.height = Math.min(userInput.scrollHeight, 120) + 'px';
});

// 페이지 로드 시 현재 채팅방 로드
document.addEventListener('DOMContentLoaded', () => {
    const activeRoom = document.querySelector('.chat-room-item.active');
    if (activeRoom) {
        currentRoomId = activeRoom.dataset.roomId;
        loadChatRoom(currentRoomId);
    }
}); 