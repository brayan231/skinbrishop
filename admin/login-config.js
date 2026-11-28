// Usuario y contraseña del panel (se cambian aquí, sin Firebase).
// La contraseña NO se escribe tal cual: se guarda su huella SHA-256.
// Para cambiarla: abre la consola del navegador (F12) y pega, con tu clave nueva:
//   crypto.subtle.digest('SHA-256', new TextEncoder().encode('TU_CLAVE')).then(b => console.log([...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join('')))
// y copia el resultado en passwordHash.
const LOGIN_CONFIG = {
    requireLogin: true,                 // false = entrar sin pedir usuario
    username: 'admin',
    passwordHash: 'd9cddb03581012d7296ebb2fc4767cd41e09b48f676b2a4d2eba97d3071adb3b'  // clave inicial: skinbri2026
};