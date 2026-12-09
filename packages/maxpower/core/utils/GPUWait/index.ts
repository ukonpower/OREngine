// DEV のプロファイラー用。GPU の時間を測るためにレンダラーが GPU の完了を待った時間（ms）の累計。
// WebGL は GPU を待って測るので、待った分が CPU の時間に入る。Engine は CPU の時間をこの分を引いた時計（cpuClock）で測る
export const gpuWait = { total: 0 };

// GPU を待った分を除いた CPU の時計（ms）
export const cpuClock = () => performance.now() - gpuWait.total;
