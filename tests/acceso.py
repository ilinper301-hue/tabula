"""Prueba local con Firebase simulado. Arrancar antes python3 -m http.server 8790."""
import sys
from playwright.sync_api import sync_playwright

URL = 'http://localhost:' + (sys.argv[1] if len(sys.argv) > 1 else '8790') + '/'
SDK = {
    'firebase-app.js': 'export const initializeApp = () => ({});',
    'firebase-auth.js': """
        const user = {uid: 'prueba'};
        let notify;
        export const signOut = async () => notify(null);
        export const getAuth = () => ({});
        export const getRedirectResult = () => window.redirect ? {user} : null;
        export const getAdditionalUserInfo = () => ({isNewUser: window.nueva});
        export const onAuthStateChanged = (_, cb) => {
          notify = cb;
          cb(window.redirect || window.restored ? user : null);
        };
        export class GoogleAuthProvider { setCustomParameters() {} }
        export async function signInWithPopup() {
          notify(user);
          return {user};
        }
    """,
    'firebase-firestore.js': """
        export const initializeFirestore = () => ({});
        export const persistentLocalCache = () => ({});
        export const persistentMultipleTabManager = () => ({});
        export const collection = () => 'collection';
        export const doc = () => 'doc';
        export const setDoc = async () => {};
        export function onSnapshot(ref, cb) {
          if (ref === 'doc') window.settings = () => cb({exists: () => false});
          return () => {};
        }
        export function onSnapshotsInSync(_, cb) {
          window.sync = cb;
          if (!window.delay) { window.settings(); cb(); }
          return () => {};
        }
    """,
}


def check(browser, nueva, redirect, delay, restored=False):
    page = browser.new_page(service_workers='block', viewport={'width': 360, 'height': 800})
    page.route('https://www.gstatic.com/firebasejs/**', lambda r: r.fulfill(
        content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'},
        body=SDK[r.request.url.split('/')[-1]]))
    page.add_init_script(f'window.nueva={int(nueva)} === 1; window.redirect={int(redirect)};'
                         f'window.delay={int(delay)}; window.restored={int(restored)};')
    page.set_default_timeout(5000)
    page.goto(URL + ('#/bienvenida' if restored else '#/hoy'))
    if not redirect and not restored:
        page.locator('.en-google button').click()
    page.wait_for_function('!!window.sync')
    if delay:
        page.evaluate('window.sync()')
        assert page.locator('.bv-root').count() == 0
        page.evaluate('window.settings()')
    page.evaluate('window.sync(); window.sync()')
    if nueva and not restored:
        page.locator('.bv-root').wait_for()
        assert page.get_by_text('Iniciar sesión con Google').count() == 0
        page.get_by_text('Saltar asistente').click()
    page.wait_for_url('**/#/hoy')
    page.wait_for_timeout(300)
    assert page.locator('.bv-root, .entrada').count() == 0
    # Ni una ruta guardada ni el historial deben reiniciar la bienvenida.
    page.evaluate("location.hash = '#/bienvenida'")
    page.wait_for_url('**/#/hoy')
    assert page.locator('.bv-root').count() == 0
    if restored:
        page.evaluate("""async () => {
          localStorage.setItem('tabula.sinCuenta', '1');
          const {signOutAndClear} = await import('/js/sync.js');
          await signOutAndClear({forzar:true});
        }""")
        page.wait_for_function("localStorage.getItem('tabula.sinCuenta') === null")
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    for new in (False, True):
        for redirect in (False, True):
            for delay in (False, True):
                check(browser, new, redirect, delay)
    check(browser, False, False, True, restored=True)
    print('9 escenarios de acceso correctos')
