// Chrome can offer installation before React has loaded, so an inline script in the
// layout keeps the event on `window` and announces it.
export const CAPTURE_INSTALL = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__install=e;dispatchEvent(new Event("install-change"))});addEventListener("appinstalled",function(){window.__install=null;try{localStorage.setItem("installed","1")}catch(e){}dispatchEvent(new Event("install-change"))})`;
