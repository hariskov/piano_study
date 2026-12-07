interface View {
  top: number;
  height: number;
  scrollTop: number;
}

interface Item {
  top: number;
  height: number;
}

// Scrolling only the sheet keeps the page still; scrollIntoView would also move the window.
export function sheetScrollTop(view: View, item: Item): number | undefined {
  if (item.top >= view.top && item.top + item.height <= view.top + view.height) {
    return undefined;
  }
  const middle = item.top - view.top + view.scrollTop + item.height / 2;
  return Math.max(0, middle - view.height / 2);
}
