// Netlify may preserve callback query parameters on the redirected document.
export function readLastfmReturn(search,hash){
 const [page,a,b]=hash.replace(/^#/,'').split('/');
 if(page!=='integrations')return null;
 const q=new URLSearchParams(search);
 if(!a&&!b&&!q.has('state')&&!q.has('token'))return null;
 const state=a||q.get('state'),token=b||q.get('token');
 if(!state||!token||q.getAll('state').length>1||q.getAll('token').length>1||(a&&q.has('state')&&q.get('state')!==a)||(b&&q.has('token')&&q.get('token')!==b))return {invalid:true};
 return {state,token};
}
