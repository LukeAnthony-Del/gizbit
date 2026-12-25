# Gizbit

Installable bank for gizbits (₲).

The project files live in `Gizbit Network`:

- `Gizbit Network/Network` is Gizbit Network
- `Gizbit Network/Terminal` is Gizbit Terminal

**Gizbit Network:** https://lukeanthony-del.github.io/gizbit/

Install that page on the main phone. Balances lists each account. New accounts start at 0 gizbits. With+Dep. is where this phone deposits and withdraws.

**Gizbit Terminal:** https://lukeanthony-del.github.io/gizbit/terminal/

Install that page on the other phone. Log in with an account password from Gizbit Network, then deposit or withdraw. The main phone adds or subtracts the gizbits when it is open.

## Run locally

From this folder:

```
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open:

- Network: http://127.0.0.1:8765/Gizbit%20Network/Network/network.html
- Terminal: http://127.0.0.1:8765/Gizbit%20Network/Terminal/terminal.html

The live GitHub Pages addresses stay the same. The Pages deploy copies the organised files back to those addresses.
