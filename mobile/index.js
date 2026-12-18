// The app's entry.
//
// `background-tasks` has to be imported here, ahead of the router, so that the
// push handlers exist whenever the JavaScript bundle loads, including when
// Android starts the app with no screen to deliver a push (see that file).
import './data/background-tasks';
import 'expo-router/entry';
