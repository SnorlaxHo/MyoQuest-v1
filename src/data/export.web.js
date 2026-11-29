export const exportAvailable = true;
export async function deliver(name,body,type) {
  const url=URL.createObjectURL(new Blob([body],{type}));
  try {
    const a=document.createElement('a');
    a.href=url;a.download=name;document.body.appendChild(a);
    try {a.click();} finally {a.remove();}
  } finally {setTimeout(()=>URL.revokeObjectURL(url),30000);}
}
