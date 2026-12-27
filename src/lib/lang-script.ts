export const LANG_KEY = "faceframe:lang";
/** Runs before first paint: hides the English page for the moment until German is applied. */
export const LANG_SCRIPT = `try{var l=localStorage.getItem("${LANG_KEY}")||navigator.language;if(l.slice(0,2)==="de"){var c=document.documentElement.classList;c.add("lang-pending");setTimeout(function(){c.remove("lang-pending")},2500)}}catch(e){}`;

