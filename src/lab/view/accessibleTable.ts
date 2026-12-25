/** Screen-reader table with row and column headers, kept separate from the drawn grid. */
import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { Node } from "scenerystack/scenery";

/**
 * Build a table without graphics. The first cell of each row is its header. Columns with an empty
 * title and rows without values are hidden.
 */
export function accessibleTable(
  caption: TReadOnlyProperty<string>,
  headers: readonly TReadOnlyProperty<string>[],
  rows: readonly TReadOnlyProperty<readonly string[]>[],
): Node {
  const cell = (tagName: string, text: TReadOnlyProperty<string>, scope?: string) => {
    const node = new Node({ tagName, innerContent: text });
    if (scope) {
      node.setPDOMAttribute("scope", scope);
    }
    return node;
  };
  const showColumn = (node: Node, column: number) => {
    headers[column]?.link((title) => {
      node.pdomVisible = title.length > 0;
    });
    return node;
  };
  const heading = new Node({
    tagName: "tr",
    children: headers.map((title, column) => showColumn(cell("th", title, "col"), column)),
  });
  const body = rows.map((valuesProperty) => {
    const row = new Node({
      tagName: "tr",
      children: headers.map((_title, column) => {
        const textProperty = new DerivedProperty([valuesProperty], (values) => values[column] ?? "");
        return showColumn(column === 0 ? cell("th", textProperty, "row") : cell("td", textProperty), column);
      }),
    });
    valuesProperty.link((values) => {
      row.pdomVisible = values.length > 0;
    });
    return row;
  });
  return new Node({ tagName: "table", children: [cell("caption", caption), heading, ...body] });
}
