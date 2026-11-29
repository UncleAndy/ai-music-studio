// How much free disk space PyTorch needs while it is installed. The CUDA build is a download of about 2.8 GB; pip
// keeps the download and the unpacked files at the same time, so about 8 GB must be free. A disk that ran full in
// the middle left PyTorch broken (GitHub issue #118: "[Errno 28] No space left on device"), so the space is checked
// before anything is replaced. No Electron here, so the unit tests can load it.

export function torchSpaceNeededGb(torchVariant: string): number {
  return torchVariant === 'cuda' ? 8 : 4
}

/** a message when there is too little room (null: enough, or the free space is not known) */
export function lowSpaceMessage(freeGb: number | null, neededGb: number, what: string, drive = 'the drive of the app data'): string | null {
  if (freeGb === null || freeGb >= neededGb) return null
  return `Not enough free disk space for ${what}: ${freeGb} GB free, about ${neededGb} GB needed. ` +
    `Free about ${neededGb + 2} GB on ${drive} (Disk Cleanup, the Temp folder, the recycle bin) and press "Install selected" again. Nothing was changed.`
}
