const ALGORITHM_NAME = "ECDH";
const NAMED_CURVE = "P-256";
const ENCRYPTION_ALGO = "AES-GCM";

export async function generateKeyPair() {
    return await window.crypto.subtle.generateKey(
        { name: ALGORITHM_NAME, namedCurve: NAMED_CURVE },
        true,
        ["deriveKey", "deriveBits"]
    );
}

export async function exportPublicKey(key) {
    const exported = await window.crypto.subtle.exportKey("jwk", key);
    return exported;
}

export async function exportPrivateKey(key) {
    const exported = await window.crypto.subtle.exportKey("jwk", key);
    return JSON.stringify(exported);
}

export async function importPublicKey(jwk) {
    return await window.crypto.subtle.importKey(
        "jwk",
        typeof jwk === 'string' ? JSON.parse(jwk) : jwk,
        { name: ALGORITHM_NAME, namedCurve: NAMED_CURVE },
        true,
        []
    );
}

export async function importPrivateKey(jwkString) {
    const jwk = JSON.parse(jwkString);
    return await window.crypto.subtle.importKey(
        "jwk",
        jwk,
        { name: ALGORITHM_NAME, namedCurve: NAMED_CURVE },
        true,
        ["deriveKey", "deriveBits"]
    );
}

export async function deriveSharedSecret(privateKey, publicKey) {
    return await window.crypto.subtle.deriveKey(
        { name: ALGORITHM_NAME, public: publicKey },
        privateKey,
        { name: ENCRYPTION_ALGO, length: 256 },
        false,
        ["encrypt", "decrypt"]
    );
}

export async function encryptMessage(sharedSecret, message) {
    const encoder = new TextEncoder();
    const data = encoder.encode(message);
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await window.crypto.subtle.encrypt(
        { name: ENCRYPTION_ALGO, iv: iv },
        sharedSecret,
        data
    );
    
    // We need to return IV + ciphertext to decrypt it later
    const ivArray = Array.from(iv);
    const cipherArray = Array.from(new Uint8Array(ciphertext));
    return JSON.stringify({ iv: ivArray, ciphertext: cipherArray });
}

export async function decryptMessage(sharedSecret, encryptedPackage) {
    const { iv, ciphertext } = JSON.parse(encryptedPackage);
    const ivUint8 = new Uint8Array(iv);
    const cipherUint8 = new Uint8Array(ciphertext);
    
    try {
        const decryptedContent = await window.crypto.subtle.decrypt(
            { name: ENCRYPTION_ALGO, iv: ivUint8 },
            sharedSecret,
            cipherUint8
        );
        const decoder = new TextDecoder();
        return decoder.decode(decryptedContent);
    } catch (e) {
        console.error("Decryption failed", e);
        return "[Decryption Error: Keys Mismatch]";
    }
}
