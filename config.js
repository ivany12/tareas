// Configuración pública de Firebase (identifica el proyecto; la seguridad la dan las reglas de la base).
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyCIfBIxEcgK1NfBxODlb-Zfwj2jlFudZXI",
  authDomain: "shivos-gestion.firebaseapp.com",
  projectId: "shivos-gestion",
  storageBucket: "shivos-gestion.firebasestorage.app",
  messagingSenderId: "761645949791",
  appId: "1:761645949791:web:3d37ad1af8ccf95bc84cea"
};
// Local (documento tareas/{local} en Firestore) y dueño: único que puede crearlo y cambiar tareas, equipo y ajustes.
window.TAREAS_LOCAL = 'shivos';
window.TAREAS_OWNER = 'ivanyacar@gmail.com';
