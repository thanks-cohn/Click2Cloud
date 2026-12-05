"""Send a bounded XTest mouse gesture to a disposable Chrome fixture."""
import sys
from Xlib import X, XK, display
from Xlib.ext import xtest
client = display.Display()
root = client.screen().root
windows = [w for w in root.query_tree().children if w.get_wm_class()
           and 'chrom' in str(w.get_wm_class()).lower()
           and w.get_attributes().map_state == X.IsViewable
           and w.get_geometry().width > 400]
if not windows:
    raise RuntimeError('No disposable Chrome window found on this X display')
window = windows[-1]
window.set_input_focus(X.RevertToParent, X.CurrentTime)
if sys.argv[1] == 'right':
    x, y = map(int, sys.argv[2:4])
    xtest.fake_input(client, X.MotionNotify, x=x, y=y)
    xtest.fake_input(client, X.ButtonPress, 3)
    xtest.fake_input(client, X.ButtonRelease, 3)
elif sys.argv[1] == 'click':
    x, y = map(int, sys.argv[2:4])
    xtest.fake_input(client, X.MotionNotify, x=x, y=y)
    xtest.fake_input(client, X.ButtonPress, 1)
    xtest.fake_input(client, X.ButtonRelease, 1)
elif sys.argv[1] == 'keys':
    keys = [client.keysym_to_keycode(XK.string_to_keysym(name)) for name in sys.argv[2:]]
    for key in keys:
        xtest.fake_input(client, X.KeyPress, key)
    for key in reversed(keys):
        xtest.fake_input(client, X.KeyRelease, key)
else:
    x, y = map(int, sys.argv[1:3])
    key = client.keysym_to_keycode(XK.string_to_keysym('Alt_L'))
    xtest.fake_input(client, X.MotionNotify, x=x, y=y)
    xtest.fake_input(client, X.KeyPress, key)
    xtest.fake_input(client, X.ButtonPress, 1)
    xtest.fake_input(client, X.ButtonRelease, 1)
    xtest.fake_input(client, X.KeyRelease, key)
client.sync()
