export function createTrueRemoteWelcome({document, storage, prepare, onError}) {
  let shown = false;

  return function show(accountId) {
    const key = 'trueRemoteWelcome:' + accountId;
    if (shown || storage.getItem(key)) return;

    const dialog = document.createElement('dialog');
    dialog.id = 'true-remote-welcome';
    dialog.setAttribute('aria-labelledby', 'true-remote-welcome-title');
    dialog.innerHTML = `
      <div class="dialog-head">
        <h2 id="true-remote-welcome-title">Welcome to True Remote.</h2>
        <button type="button" aria-label="Close">×</button>
      </div>
      <div class="dialog-body">
        <p>Save directly to your cloud. Just right-click and save, or assign your favorite locations in File Explorer.</p>
        <p>Thank you for connecting your cloud. Have a wonderful day!</p>
        <p>♡ The ReDown Team</p>
      </div>
      <div class="dialog-foot">
        <button type="button">Skip</button>
        <button type="button" class="primary" autofocus>Start Saving</button>
      </div>`;
    let dismissed = false;
    function dismiss() {
      if (dismissed) return;
      dismissed = true;
      void prepare().catch(onError);
      try { storage.setItem(key, 'seen'); } catch { /* The setup request is already in flight. */ }
      dialog.close();
      dialog.remove();
    }
    for (const button of dialog.querySelectorAll('button')) button.addEventListener('click', dismiss);
    dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
    document.body.append(dialog);
    dialog.showModal();
    shown = true;
  };
}
