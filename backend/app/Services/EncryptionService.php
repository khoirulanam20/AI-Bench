<?php

namespace App\Services;

use RuntimeException;

class EncryptionService
{
    /**
     * The encryption cipher algorithm.
     */
    private const CIPHER = 'aes-256-cbc';

    /**
     * Encrypt the given data using AES-256-CBC.
     */
    public function encrypt(string $data): string
    {
        $key = $this->getKey();
        $iv = random_bytes(openssl_cipher_iv_length(self::CIPHER));

        $encrypted = openssl_encrypt($data, self::CIPHER, $key, OPENSSL_RAW_DATA, $iv);

        if ($encrypted === false) {
            throw new RuntimeException('Encryption failed.');
        }

        // Prepend the IV to the ciphertext so we can extract it during decryption
        return base64_encode($iv . $encrypted);
    }

    /**
     * Decrypt the given encrypted data using AES-256-CBC.
     */
    public function decrypt(string $encryptedData): string
    {
        $key = $this->getKey();
        $decoded = base64_decode($encryptedData, true);

        if ($decoded === false) {
            throw new RuntimeException('Invalid encrypted data format.');
        }

        $ivLength = openssl_cipher_iv_length(self::CIPHER);
        $iv = substr($decoded, 0, $ivLength);
        $ciphertext = substr($decoded, $ivLength);

        $decrypted = openssl_decrypt($ciphertext, self::CIPHER, $key, OPENSSL_RAW_DATA, $iv);

        if ($decrypted === false) {
            throw new RuntimeException('Decryption failed.');
        }

        return $decrypted;
    }

    /**
     * Retrieve the encryption key from configuration.
     */
    private function getKey(): string
    {
        $key = config('app.encryption_key');

        if (empty($key)) {
            throw new RuntimeException('The ENCRYPTION_KEY is not configured. Set it in your .env file.');
        }

        return $key;
    }
}
