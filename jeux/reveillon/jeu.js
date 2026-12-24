/* Le Réveillon Fou : inscription au catalogue de la console. */
Console.ajouterJeu({
  id: 'reveillon',
  nom: 'Le Réveillon Fou',
  emoji: '🎄',
  description: 'La grande soirée de Noël à 6 : 11 défis de 20 h à 7 h (quiz, dessin, juste prix, duels, tu me connais, mimes, émojis mystère…), classement et cadeaux du Père Noël. Soirée complète ou version courte. Des lutins-robots tiennent les places vides.',
  min: 1,
  max: 6,
  barre: false,
  perso: true,
  vignette: 'assets/vignettes/reveillon.jpg',
  creer: function (api) { return RF.creerPartie(api); }
});
