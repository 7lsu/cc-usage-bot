const raw = `key
val`

let json = {}
const a = raw.split('\n')
for (let i = 0; i < a.length; i += 2) {
    json[a[i]] = a[i + 1]
}
console.log(JSON.stringify(json))
