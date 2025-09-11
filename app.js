( () => {
    // ====== Congig =======
    const SESSION_KEY = "sessionUser";
    const LOCK_KEY = "loginLockUntil";
    const MAX_ATTEMPTS = 3;
    const LOCK_TIME_MS = 30_000; // 30 segundos
    const USERS_URL = "users.json"; // archivo JSON opcional

    // Fallback si no hay servidor o falla el fetch
    const FALLBACK_USERS = [
        { username: "alex", email: "alex@example.com",  password: "123456", name: "Alex Navarro", role: "admin" },
        { username: "maria",email: "maria@example.com", password: "querty", name: "María Pérez", role: "user" },
        { username: "juan", email: "juan@example.com",  password: "user123", name: "Juan Díaz", role: "user" }
    ];

    // ====== Dom =======
    const $form      = document.getElementById("login-form");
    const $username  = document.getElementById("username");
    const $password  = document.getElementById("password");
    const $remember  = document.getElementById("remember");
    const $btnLogin  = document.getElementById("login-btn");
    const $message   = document.getElementById("message");
    const $loginCard = document.getElementById("login-card");
    const $dashboard = document.getElementById("dashboard");
    const $userName  = document.getElementById("user-name");
    const $userRole  = document.getElementById("user-role");
    const $btnLogout = document.getElementById("logout-btn");

    let users = [];
    let attempts = 0;
    let lockTimer = null;

    // ====== Utils =======
    const now = () => Date.now();

    const showMessage = (text, type = "") => {
        $message.textContent = text;
        $message.classList.remove("error", "success"); 
        if (type) $message.classList.add(type);
    }; 

    const toggleLogin = (show) => {
        $loginCard.classList.toggle("hidden", !show);
        $dashboard.classList.toggle("hidden", show);
    };

    const loginSuccess = (user, remember) => {
        // Persistir sesión si quiere recordar
        if (remember) {
            localStorage.setItem(SESSION_KEY, JSON.stringify({
                username: user.username,
                name: user.name,
                role: user.role,
                email: user.email || ""
            }));
        }
        // Mostrar dashboard
        $userName.textContent = user.name || user.username;
        $userRole.textContent = user.role || "user";
        toggleLogin(false);
        showMessage("");
    };

    const logout = () => {
        localStorage.removeItem(SESSION_KEY);
        toggleLogin(true);
        $form.reset();
        attempts = 0;
        clearLock();
        showMessage("Sesión cerrada.");
    };

    const findUser = (identifier, password) => {
        const id = (identifier || "").trim().toLowerCase();
        const pwd = password || "";
        return users.find(u => 
            (u.username.toLowerCase() === id || u.email?.toLowerCase() === id) && u.password === pwd
        );
};

    const setLock = (ms) => {
        const until = now() + ms;
        localStorage.setItem(LOCK_KEY, String(until));
        applyLockState();
    };
    
    const clearLock = () => {
        localStorage.removeItem(LOCK_KEY);
        $username.disabled = false;
        $password.disabled = false;
        $btnLogin.disabled = false;
        if (lockTimer) {
            clearInterval(lockTimer);
            lockTimer = null;
        }
    };

    const applyLockState = () => {
        const lockUntil = Number(localStorage.getItem(LOCK_KEY) || 0);
        if (lockUntil > now()) {
            $username.disabled = true;
            $password.disabled = true;
            $btnLogin.disabled = true;

            // contador regresivo visual
            const udpate = () => {
                const remaining = Math.max(0, lockUntil - now());
                const secs = Math.ceil(remainin / 1000);
                showMessage(`Demasiados intentos fallidos. Inténta de nuevo en ${secs} s...`, "error");
                if (remaining <= 0) clearLock();
            };
        udpate();
        if (!lockTimer) lockTimer = setInterval (udpate, 250);
    }    else {
        clearLock();
    }
};

const tryAutoLogin = () => {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return false;
    try {
        const session = JSON.parse(raw);
        if (session?.name || session?.username) {
            $userName.textContent = session.name || session.username;
            $userRole.textContent = session.role || "user";
            toggleLogin(false);
            return true;
        }
    }  catch {}
    return false;
};  

const loadUsers = async () => {
    // intenta leer users.json. si falla, usa FALLBACK_USERS.
    try {
        const res = await fetch(USERS_URL, { cache: "no-store" });
        if(!res.ok) throw new Error('HTTP ${res.status}');
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error("JSON invalido");
        return data;
    }  catch {
        return FALLBACK_USERS;
    }    
}; 

// ====== Eventos =======

document.addEventListener("DOMContentLoaded", async () => {
    users = await loadUsers();
    applyLockState();

    // Auto-Login si hay sesion guardada
    if (tryAutoLogin()) return;

    // Enfocar Primer input
    $username.focus();      
});

$form.addEventListener("submit", (e) => {
    e.preventDefault();
    
    // Si está bloqueado, no continuar
    const lockUntil = Number(localStorage.getItem(LOCK_KEY) || 0);
    if (lockUntil > now()) return;

    // Validacición simple
    if (!$username.value.trim() || !$password.value.trim()) {
        showMessage("Completa usuario y contraseña.", "error");
        return;
    }

    const user = findUser($username.value, $password.value);
    if (user) {
        attempts = 0;
        showMessage("Ingreso exitoso.", "success");
        loginSuccess(user, $remember.checked);
    } else {
        attempts++;
        const left = Math.max(0, MAX_ATTEMPTS - attempts);
        if (left === 0) {
            showMessage("Credenciales incorrectas. Cuenta bloqueada por 30s.", "error"); 
            setLock(LOCK_TIME_MS);
        } else {
            showMessage('Credenciales incorrectas. Intentos restantes: ${left}.' , "error");
        }

}
});

$btnLogout.addEventListener("click", logout);
})();     



