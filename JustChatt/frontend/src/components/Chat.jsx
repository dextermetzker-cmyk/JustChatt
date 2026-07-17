import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import axios from 'axios';
import { importPrivateKey, importPublicKey, deriveSharedSecret, encryptMessage, decryptMessage } from '../utils/crypto';

const API_URL = '/api';

export default function Chat({ user, privateKeyJWK, onLogout }) {
    const [friends, setFriends] = useState([]);
    const [pendingRequests, setPendingRequests] = useState([]);
    const [activeUser, setActiveUser] = useState(null);
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [socket, setSocket] = useState(null);
    const [privateKey, setPrivateKey] = useState(null);
    const [sharedSecrets, setSharedSecrets] = useState({});
    
    const [showAddFriend, setShowAddFriend] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);

    const messagesEndRef = useRef(null);

    const fetchFriends = async () => {
        try {
            const res = await axios.get(`${API_URL}/friends`, {
                headers: { Authorization: `Bearer ${user.token}` }
            });
            const allFriends = res.data;
            setFriends(allFriends.filter(f => f.status === 'accepted'));
            setPendingRequests(allFriends.filter(f => f.status === 'pending' && f.receiver_id === user.userId));
        } catch (e) {
            console.error(e);
        }
    };

    useEffect(() => {
        importPrivateKey(privateKeyJWK).then(key => setPrivateKey(key));
        fetchFriends();

        // Connect to relative socket path
        const newSocket = io({
            auth: { token: user.token }
        });

        newSocket.on('receive_message', (msg) => {
            setMessages(prev => [...prev, msg]);
        });

        newSocket.on('friend_request', (req) => {
            fetchFriends();
        });

        setSocket(newSocket);

        return () => newSocket.close();
    }, [user, privateKeyJWK]);

    useEffect(() => {
        if (activeUser && socket) {
            socket.emit('fetch_messages', activeUser.id, (response) => {
                if (response.messages) {
                    setMessages(response.messages);
                }
            });
        }
    }, [activeUser, socket]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const getSharedSecret = async (otherUser) => {
        if (sharedSecrets[otherUser.id]) return sharedSecrets[otherUser.id];
        
        const pubKey = await importPublicKey(otherUser.public_key);
        const secret = await deriveSharedSecret(privateKey, pubKey);
        
        setSharedSecrets(prev => ({ ...prev, [otherUser.id]: secret }));
        return secret;
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        try {
            const res = await axios.get(`${API_URL}/users/search?q=${searchQuery}`, {
                headers: { Authorization: `Bearer ${user.token}` }
            });
            setSearchResults(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    const sendRequest = async (receiverId) => {
        try {
            await axios.post(`${API_URL}/friends/request`, { receiver_id: receiverId }, {
                headers: { Authorization: `Bearer ${user.token}` }
            });
            alert('Request sent!');
            setSearchResults([]);
            setSearchQuery('');
        } catch (err) {
            alert('Error sending request. Maybe already sent?');
        }
    };

    const acceptRequest = async (requestId) => {
        try {
            await axios.post(`${API_URL}/friends/accept`, { request_id: requestId }, {
                headers: { Authorization: `Bearer ${user.token}` }
            });
            fetchFriends();
        } catch (err) {
            console.error(err);
        }
    };

    const MessageBubble = ({ msg, isSent }) => {
        const [decryptedText, setDecryptedText] = useState('Decrypting...');
        
        useEffect(() => {
            let isMounted = true;
            const decrypt = async () => {
                if (!activeUser || !privateKey) return;
                const otherUser = isSent ? activeUser : friends.find(f => f.id === msg.sender_id);
                if(!otherUser) return;

                const secret = await getSharedSecret(otherUser);
                const text = await decryptMessage(secret, msg.encrypted_content);
                if (isMounted) setDecryptedText(text);
            };
            decrypt();
            return () => { isMounted = false; };
        }, [msg]);

        const timeString = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        return (
            <div className={`message ${isSent ? 'sent' : 'received'}`}>
                <div>{decryptedText}</div>
                <div className="message-time">{timeString}</div>
            </div>
        );
    };

    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim() || !activeUser || !privateKey) return;

        const secret = await getSharedSecret(activeUser);
        const encryptedContent = await encryptMessage(secret, input);

        socket.emit('send_message', {
            receiver_id: activeUser.id,
            encrypted_content: encryptedContent
        }, (response) => {
            if (response.success) {
                setMessages(prev => [...prev, response.message]);
            }
        });

        setInput('');
    };

    return (
        <div className="chat-container glass-panel">
            <div className="sidebar">
                <div className="sidebar-header">
                    SecureChat
                    <button className="logout-btn" onClick={onLogout}>Logout</button>
                </div>
                
                <div style={{ display: 'flex', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                    <div 
                        style={{ flex: 1, padding: '1rem', textAlign: 'center', cursor: 'pointer', background: !showAddFriend ? 'rgba(99, 102, 241, 0.15)' : 'transparent' }}
                        onClick={() => setShowAddFriend(false)}
                    >
                        Arkadaşlar
                    </div>
                    <div 
                        style={{ flex: 1, padding: '1rem', textAlign: 'center', cursor: 'pointer', background: showAddFriend ? 'rgba(99, 102, 241, 0.15)' : 'transparent' }}
                        onClick={() => setShowAddFriend(true)}
                    >
                        Ekle
                    </div>
                </div>

                <div className="user-list">
                    {!showAddFriend ? (
                        <>
                            {pendingRequests.length > 0 && (
                                <div style={{ padding: '1rem', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                                    <h4 style={{ margin: '0 0 10px 0', fontSize: '0.9rem', color: '#818cf8' }}>Bekleyen İstekler</h4>
                                    {pendingRequests.map(req => (
                                        <div key={req.request_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                                            <span style={{ fontSize: '0.9rem' }}>{req.username}</span>
                                            <button 
                                                style={{ padding: '0.4rem 0.8rem', width: 'auto', fontSize: '0.8rem' }}
                                                onClick={() => acceptRequest(req.request_id)}
                                            >Kabul Et</button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {friends.length === 0 ? (
                                <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>Henüz arkadaşın yok.</div>
                            ) : (
                                friends.map(u => (
                                    <div 
                                        key={u.id} 
                                        className={`user-item ${activeUser?.id === u.id ? 'active' : ''}`}
                                        onClick={() => setActiveUser(u)}
                                    >
                                        <div className="avatar">{u.username.substring(0, 2)}</div>
                                        <div>{u.username}</div>
                                    </div>
                                ))
                            )}
                        </>
                    ) : (
                        <div style={{ padding: '1rem' }}>
                            <form onSubmit={handleSearch} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                                <input 
                                    type="text" 
                                    placeholder="Kullanıcı ara..." 
                                    value={searchQuery} 
                                    onChange={e => setSearchQuery(e.target.value)} 
                                    style={{ marginBottom: 0 }}
                                />
                                <button type="submit" style={{ width: 'auto', padding: '0 1rem' }}>Bul</button>
                            </form>
                            
                            <div>
                                {searchResults.map(u => (
                                    <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', padding: '0.5rem', background: 'rgba(255,255,255,0.05)', borderRadius: '8px' }}>
                                        <span>{u.username}</span>
                                        <button 
                                            style={{ padding: '0.4rem 0.8rem', width: 'auto', fontSize: '0.8rem' }}
                                            onClick={() => sendRequest(u.id)}
                                        >Ekle</button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
            
            <div className="chat-area">
                {!showAddFriend && activeUser ? (
                    <>
                        <div className="chat-header">
                            {activeUser.username} ile şifreli sohbet
                        </div>
                        <div className="messages">
                            {messages
                                .filter(m => 
                                    (m.sender_id === user.userId && m.receiver_id === activeUser.id) ||
                                    (m.sender_id === activeUser.id && m.receiver_id === user.userId)
                                )
                                .map(msg => (
                                <MessageBubble 
                                    key={msg.id} 
                                    msg={msg} 
                                    isSent={msg.sender_id === user.userId} 
                                />
                            ))}
                            <div ref={messagesEndRef} />
                        </div>
                        <form className="message-input" onSubmit={handleSend}>
                            <input 
                                type="text" 
                                placeholder="Şifreli bir mesaj yaz..." 
                                value={input}
                                onChange={e => setInput(e.target.value)}
                            />
                            <button type="submit">Gönder</button>
                        </form>
                    </>
                ) : (
                    <div className="no-chat">Sohbete başlamak için bir arkadaş seç.</div>
                )}
            </div>
        </div>
    );
}
