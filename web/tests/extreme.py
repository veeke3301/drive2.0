from pathlib import Path
src=Path('drive.py').read_text().replace('quality:4','quality:6').replace('qa.fire(\'back\');return','return').replace('for route in sys.argv', '''t.screenshot(path=str(dest/'graphics.png'))
t.evaluate("qa.fire('back')")
for route in sys.argv''')
exec(src)
