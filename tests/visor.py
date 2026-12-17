"""Visor de impresión. Servir Tabula en 8790 y ejecutar python3 tests/visor.py.
PDFJS_DIR opcional apunta al directorio build de pdfjs-dist 3.11.174.
"""
import base64
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium')
    p = browser.new_page(viewport={'width': 1366, 'height': 850}, service_workers='block')
    errors = []
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.set_default_timeout(6000)
    if os.getenv('PDFJS_DIR'):
        p.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/*',
                lambda r: r.fulfill(path=Path(os.environ['PDFJS_DIR']) / r.request.url.split('/')[-1],
                                    headers={'Access-Control-Allow-Origin': '*'}, content_type='application/javascript'))
    p.set_content('<style>h1{font-size:42px}p{font-size:28px}section{break-before:page}</style>'
                  '<h1>Sumas y restas</h1><p>Nombre: ____________________</p>'
                  + '<p>5 + 2 = ____ &emsp; 8 − 3 = ____</p>' * 8 + '<section><h1>Soluciones</h1></section>')
    data = base64.b64encode(p.pdf(format='A4', margin={'left': '2cm', 'top': '2cm'})).decode()
    p.goto('http://localhost:8790/#/hoy')
    p.locator('#en-sin-cuenta').click()
    p.get_by_text('Saltar asistente').click()
    p.evaluate("""async data => {
      const {store} = await import('/js/store.js');
      const {saveFile, makeThumbnail} = await import('/js/files.js');
      const file = new File([Uint8Array.from(atob(data), c => c.charCodeAt(0))], 'sumas.pdf', {type:'application/pdf'});
      const meta = await makeThumbnail(file, file.type);
      if (!meta.miniatura || meta.paginas !== 2) throw Error('Se esperaba un PDF de dos páginas');
      for (const titulo of ['Sumas y restas','Comprensión lectora','Los animales']) {
        const doc = store.add('documentos',{titulo, ...await saveFile(file), ...meta});
        store.add('impresiones',{documentoId:doc.id,fecha:new Date().toLocaleDateString('sv-SE'),copias:25,estado:'pendiente'});
      }
    }""", data)
    p.goto('http://localhost:8790/#/documentos?tab=imprimir')
    p.locator('.dv-stage canvas').wait_for()
    assert p.locator('.dc-qcard .dc-thumb img').count() == 3
    if os.getenv('SCREENSHOT'):
        p.screenshot(path=os.environ['SCREENSHOT'])
    p.get_by_label('Página siguiente').click()
    p.get_by_text('2 de 2', exact=True).wait_for()
    p.get_by_text('Ampliar', exact=True).click()
    assert p.locator('dialog[open] canvas').is_visible()
    p.keyboard.press('Escape')
    p.locator('.dv-frame > .dv-view').wait_for()
    p.get_by_label('Una copia más').click()
    p.locator('.dv-settings select').select_option('color')
    assert p.get_by_text('2 de 2', exact=True).is_visible()
    p.locator('.dc-qcard .dc-card-open').nth(1).click()
    p.get_by_text('1 de 2', exact=True).wait_for()
    p.locator('.dc-qcard .dc-card-open').first.click()
    assert p.locator('.dv-step input').input_value() == '26'
    assert p.locator('.dv-settings select').input_value() == 'color'
    p.locator('.dv-actions .btn-primary').click()
    p.locator('iframe[src^="blob:"]').first.wait_for(state='attached')
    p.wait_for_function("!document.querySelector('.dv-actions .btn-primary').disabled")
    assert p.locator('.dc-qcard.is-done').count() == 0
    p.locator('.dv-actions .btn').last.click()
    assert p.locator('.dc-qcard.is-done').count() == 1
    assert p.locator('.dv-title span').first.inner_text() == 'Comprensión lectora'
    for width in [1101, 1000, 390, 1280]:
        p.set_viewport_size({'width':width, 'height':768})
        p.wait_for_function("document.querySelector('.dv-panel').hidden === (innerWidth < 1000)")
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    p.locator('.dv-stage canvas').wait_for()
    p.route('https://cdnjs.cloudflare.com/**', lambda r: r.abort())
    p.reload()
    p.get_by_text('Vista previa no disponible').wait_for()
    assert p.locator('.dv-actions .btn-primary').is_enabled()
    assert not errors, errors
    print('Visor PDF: correcto')
