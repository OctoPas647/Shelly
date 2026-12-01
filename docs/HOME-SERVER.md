# Shelly backups on your home server

Shelly can save its backup (every module, progress, stats, profile and settings, but never AI keys) to a folder on your
server laptop (**DESKTOP-GSTS12T**) over **Tailscale**, every day by itself. The folder is `E:\Samba\Shelly`, so the
backups are also visible on the Samba share. Why: `docs/DECISIONS.md` D10.

It is a small WebDAV server in Docker, next to Immich.

## 1. Start it (once)

1. Make the folder `E:\Samba\Shelly`.
2. Copy `docs/home-server/docker-compose.yml` and `docs/home-server/config.yml` into a folder on the server, e.g. `E:\shelly-webdav`.
3. In `config.yml`, change `password: "change-me"` to a password of your own.
4. In that folder: `docker compose up -d`
5. Check it: `docker logs shelly-webdav` should say it listens on `0.0.0.0:6065`.

## 2. Connect Shelly

Настройки → Услуги → Домашен сървър:

| Field | Value |
|---|---|
| Адрес | `http://100.79.169.111:6065/` (the server's Tailscale IP) |
| Потребител | `shelly` |
| Парола | the one from `config.yml` |

Tap **Провери**, then **Копие сега**. Switch on **Всеки ден автоматично**: Shelly then makes one backup a day, a few
seconds after you open it, while the phone is on Tailscale. The newest 14 backups are kept; older ones are deleted.

**Възстанови** lists the backups on the server and restores the one you pick (everything on the phone is replaced).

## Notes

- The Android app makes these requests itself, so plain `http://` inside your Tailscale network works and no CORS is needed.
  The web version in a browser needs the `cors` part of `config.yml` (already there).
- Windows Firewall: allow port 6065 on the Tailscale network if the phone cannot connect.
- The image is [hacdias/webdav](https://github.com/hacdias/webdav). If a newer version renames a setting, `docker logs shelly-webdav` says which.
