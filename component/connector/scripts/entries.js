// Filter in storage, including entries beyond the currently visible page.
function main(input, sdk) {
  const request = {sort:'term', limit:25, offset:(input.page - 1) * 25}
  if (input.favorites) request.filter = {favorite:true}
  const value = input.term.trim()
  if (value) request.where = [{field:'term', op:'contains', value}]
  return sdk.storage.query('list', request)
}
