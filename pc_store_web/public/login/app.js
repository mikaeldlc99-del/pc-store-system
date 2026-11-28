// Si ya hay sesión activa, ir directo al Dashboard
if (localStorage.getItem('pcstore_usuario')) {
    window.location.href = '/';
}

const formLogin = document.getElementById('formLogin');
const alerta = document.getElementById('alerta');

formLogin.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    try {
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();

        if (res.ok) {
            // Guardamos los datos del empleado logueado en el navegador
            localStorage.setItem('pcstore_usuario', JSON.stringify(data.usuario));
            window.location.href = '/';
        } else {
            alerta.textContent = data.error;
            alerta.className = 'alerta error';
        }
    } catch (error) {
        alerta.textContent = 'Error de conexión con el servidor.';
        alerta.className = 'alerta error';
    }
});
