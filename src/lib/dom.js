export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue
    if (k === 'class') node.className = v
    else if (k === 'dataset') Object.assign(node.dataset, v)
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v)
    else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v)
    } else if (k === 'html') {
      node.innerHTML = v
    } else if (k in node && typeof v !== 'string') {
      node[k] = v
    } else {
      node.setAttribute(k, v === true ? '' : v)
    }
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue
    node.append(child instanceof Node ? child : document.createTextNode(String(child)))
  }
  return node
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild)
}

export function mount(target, ...children) {
  clear(target)
  for (const child of children.flat()) {
    if (child == null || child === false) continue
    target.append(child instanceof Node ? child : document.createTextNode(String(child)))
  }
}
