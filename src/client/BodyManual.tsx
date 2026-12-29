/**
 * Downloading the body by hand, for when the built-in download is slow: copy a
 * link into a download manager, save the zip into the folder shown, press
 * install. The brain checks the file (size, SHA-256), unpacks and starts it;
 * there is nothing to unzip or run.
 */

import { useCallback, useEffect, useState } from 'react'
import type { ManualInstall } from '../dsh/body-install.ts'
import { herApi } from './api.ts'
import { useT } from './i18n.tsx'
import type { Apply } from './parts.tsx'

/** How often to look whether the file has arrived. */
const LOOK_MS = 3000

const mb = (bytes: number) => (bytes / 1e6).toFixed(0)

export function BodyManual({ apply, onInstalled }: { apply: Apply; onInstalled: () => void }) {
  const t = useT()
  const [manual, setManual] = useState<ManualInstall>()
  const [error, setError] = useState<string>()
  const [copied, setCopied] = useState<string>()
  const [installing, setInstalling] = useState(false)
  const sourceName = (url: string, i: number) => (i === 0 ? t('GitHub 原地址', 'GitHub source') : `${t('镜像', 'Mirror')} ${new URL(url).host}`)

  const look = useCallback(async () => {
    const result = await herApi.bodyManual()
    if (result.ok) {
      setManual(result.manual)
      setError(current => (current?.startsWith(t('读不到', 'Could not read')) ? undefined : current))
    } else setError(`${t('读不到下载信息：', 'Could not read download information: ')}${result.message}`)
  }, [t])
  useEffect(() => {
    void look()
    const timer = setInterval(() => void look(), LOOK_MS)
    return () => clearInterval(timer)
  }, [look])

  const copy = (text: string) => {
    void navigator.clipboard?.writeText(text)
    setCopied(text)
    setTimeout(() => setCopied(current => (current === text ? undefined : current)), 2000)
  }
  const install = async () => {
    setInstalling(true)
    setError(undefined)
    const result = await herApi.bodyInstallDownloaded()
    setInstalling(false)
    if (result.ok) {
      await apply(Promise.resolve(result))
      onInstalled()
    } else setError(result.message)
  }

  if (manual === undefined) return <div className="her-manual">{error === undefined ? <p className="her-muted">{t('正在读下载信息…', 'Reading download information…')}</p> : <p className="her-danger">{error}</p>}</div>
  return (
    <div className="her-manual">
      <p><b>{t('1. 复制下载链接', '1. Copy a download link')}</b>{t('，放进下载软件（迅雷、IDM、浏览器都行）。版本 ', ' and paste it into a download manager (Xunlei, IDM, or a browser). Version ')}{manual.version}{t('，', ', ')}{mb(manual.size)} MB{t('。哪个快用哪个，文件都一样：', '. Use whichever is fastest; the files are identical:')}</p>
      {manual.urls.map((url, i) => (
        <div key={url} className="her-manual-row">
          <span className="her-muted">{sourceName(url, i)}</span>
          <code title={url}>{url}</code>
          <button className="her-btn small" onClick={() => copy(url)}>{copied === url ? t('已复制', 'Copied') : t('复制链接', 'Copy link')}</button>
        </div>
      ))}

      <p><b>{t('2. 把下载好的文件放到这个文件夹', '2. Put the downloaded file in this folder')}</b>{t('（不用解压）：', ' (no need to unzip):')}</p>
      <div className="her-manual-row">
        <code title={manual.folder}>{manual.folder}</code>
        <button className="her-btn small" onClick={() => copy(manual.folder)}>{copied === manual.folder ? t('已复制', 'Copied') : t('复制路径', 'Copy path')}</button>
        <button className="her-btn small" onClick={() => void herApi.bodyOpenFolder()}>{t('打开文件夹', 'Open folder')}</button>
      </div>
      <p className="her-faint">{t('文件名：', 'File: ')}{manual.file}{t('。这个文件夹在装好后也可以留着，不影响什么。', '. You can keep this folder after installation; it will not affect anything.')}</p>

      <p><b>{t('3. 安装', '3. Install')}</b>{t('：插件会核对文件没有下错或被改过，解压，然后自动启动她。', ': The plugin will verify that the file is correct and unmodified, unpack it, and start her automatically.')}</p>
      <div className="her-row">
        <button className="her-btn primary" disabled={manual.downloaded !== 'ready' || installing} onClick={() => void install()}>{installing ? t('正在核对和安装…', 'Verifying and installing…') : t('安装下载好的文件', 'Install downloaded file')}</button>
        {manual.downloaded === 'none' && <span className="her-muted">{t('还没找到文件，放进去后这里会自动变化', 'No file found yet; this will update automatically after you put it there')}</span>}
        {manual.downloaded === 'partial' && <span className="her-warn">{t('文件还不完整（', 'The file is incomplete (')}{mb(manual.downloadedSize ?? 0)} / {mb(manual.size)} MB{t('），等下载完', '); wait for the download to finish')}</span>}
        {manual.downloaded === 'ready' && !installing && <span className="her-ok">{t('✓ 找到文件了，大小正确', '✓ File found; size is correct')}</span>}
      </div>
      {error !== undefined && <p className="her-danger">{error}</p>}
      <p className="her-faint">
        {t('不用自己运行：以后 dsh 启动时会自动启动她。装好的程序在 ', 'No need to run it yourself: dsh will start her automatically from now on. The installed program is at ')}<code>{manual.program}</code>{t('，想手动打开也可以直接运行它。', ', though you can also run it directly.')}{' '}
        {t('校验值（SHA-256）：', 'Checksum (SHA-256): ')}<code>{manual.sha256}</code>
      </p>
    </div>
  )
}
