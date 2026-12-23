# Session 4 homework · Find the fastest route

Bring a working browser app to Session 5. We will try each other’s maps. HTML, CSS and JavaScript are the suggested tools.

## Draw the city

Use [graph.json](graph.json). Each of the 20 places has an id, name and screen coordinates. An SVG viewBox of `0 0 960 600` fits the map. Show each id and make the name available. Draw all 31 roads with arrowheads and visible travel times. Leave room for the arrowheads outside the nodes.

Each edge runs from `from` to `to`. Its `weight` is the travel time in minutes. The coordinates only control the drawing. Never add a reverse road automatically.

If you use fetch, run `python3 -m http.server 8000 --bind 127.0.0.1` in your project folder and open http://127.0.0.1:8000. You can also put the JSON object in a JavaScript variable.

## Find a route

1. Let users click a start and then a destination. Mark both selections.
2. Build an outgoing neighbor list from the data. Research A* and Dijkstra’s algorithm on your own. Choose and implement an algorithm that minimizes total travel time. Be ready to explain your choice. Keep the search separate from the drawing.
3. Highlight the winning roads. Show the ordered stops and total minutes. Any equally fast route counts.
4. Handle unreachable destinations and repeat selections. Let users clear the route and try again without refreshing.

## Check your work

- From A to B the direct road takes 9 minutes. Find a three-road route that takes 5.
- From B to A there is no route. Can you explain why?
- From G to G the trip takes 0 minutes.
- Try A to T, then reverse it. Check the arrows and add up each highlighted weight yourself.
- Run a second search and check that the old highlights disappear.

Bring your code, launch instructions and test results. Be ready to explain how you drew one arrow and how you recovered the route from the destination. Both parts count equally.
