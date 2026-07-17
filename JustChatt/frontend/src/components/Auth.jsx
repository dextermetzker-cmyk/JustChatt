import React, { useState } from 'react';
import axios from 'axios';
import { generateKeyPair, exportPublicKey, exportPrivateKey } from '../utils/crypto';

const API_URL = '/api';

export default function Auth({ onLogin }) {
    const [isLogin, setIsLogin] = useState(true);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        try {
            if (isLogin) {
                const res = await axios.post(`${API_URL}/login`, { username, password });
                
                const privateKeyJWK = localStorage.getItem(`privKey_${username}`);
                if (!privateKeyJWK) {
                    setError('Private key not found on this device. You cannot decrypt your messages.');
                    return;
                }
                
                onLogin(res.data, privateKeyJWK);
            } else {
                const keyPair = await generateKeyPair();
                const pubKeyJWK = await exportPublicKey(keyPair.publicKey);
                const privKeyJWK = await exportPrivateKey(keyPair.privateKey);
                
                const res = await axios.post(`${API_URL}/register`, {
                    username,
                    password,
                    public_key: JSON.stringify(pubKeyJWK)
                });
                
                localStorage.setItem(`privKey_${username}`, privKeyJWK);
                
                setIsLogin(true);
                setError('Registration successful! Please login.');
            }
        } catch (err) {
            setError(err.response?.data?.error || 'An error occurred');
        }
    };

    return (
        <div className="glass-panel">
            <h2 className="title">{isLogin ? 'Welcome Back' : 'Join SecureChat'}</h2>
            
            {error && <div style={{ color: '#ef4444', marginBottom: '1rem', textAlign: 'center', background: 'rgba(239,68,68,0.1)', padding: '0.5rem', borderRadius: '8px' }}>{error}</div>}
            
            <form onSubmit={handleSubmit}>
                <input 
                    type="text" 
                    placeholder="Username" 
                    value={username} 
                    onChange={e => setUsername(e.target.value)} 
                    required 
                />
                <input 
                    type="password" 
                    placeholder="Password" 
                    value={password} 
                    onChange={e => setPassword(e.target.value)} 
                    required 
                />
                <button type="submit">{isLogin ? 'Login' : 'Create Account'}</button>
            </form>
            
            <div className="switch-auth">
                {isLogin ? "Don't have an account? " : "Already have an account? "}
                <span onClick={() => { setIsLogin(!isLogin); setError(''); }}>
                    {isLogin ? 'Register' : 'Login'}
                </span>
            </div>
        </div>
    );
}
