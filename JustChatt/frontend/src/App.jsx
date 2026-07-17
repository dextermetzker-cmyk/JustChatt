import React, { useState } from 'react';
import Auth from './components/Auth';
import Chat from './components/Chat';
import './index.css';

function App() {
  const [user, setUser] = useState(null);
  const [privateKeyJWK, setPrivateKeyJWK] = useState(null);

  const handleLogin = (userData, privKey) => {
    setUser(userData);
    setPrivateKeyJWK(privKey);
  };

  const handleLogout = () => {
    setUser(null);
    setPrivateKeyJWK(null);
  };

  return (
    <>
      {!user ? (
        <Auth onLogin={handleLogin} />
      ) : (
        <Chat user={user} privateKeyJWK={privateKeyJWK} onLogout={handleLogout} />
      )}
    </>
  );
}

export default App;
